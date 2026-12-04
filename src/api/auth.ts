import type { SignInResponse } from "@/models/Auth";
import { useAuthStore } from "../store/authStore";
import { toast, type ToastOptions } from "vue3-toastify";
import {
  API_BASE_URL,
  REDIRECT_AFTER_LOGIN_KEY,
  REFRESH_TOKEN_URL,
  SIGN_IN_URL,
  SIGN_UP_URL,
} from "./constants";
import * as interceptorWasm from "l8-intercept";
import { traceUser } from "./user";
import { trace } from '@opentelemetry/api';

const layer8Enabled = import.meta.env.VITE_LAYER8_ENABLED === "true";

export async function interceptorFetch(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  if (layer8Enabled) {
    const tracer = trace.getTracer('fe-wasm-tracer');

    // Start a new span for the total execution time of the WASM function
    return tracer.startActiveSpan('interceptor.execution', async (span) => {
      try {
        // OTel automatically understands this as the current context.
        // When WASM calls `reqwest` -> `fetch()`, OTel JS will automatically recognize
        // that network span as a child of this `wasm_total_execution` span!
        return (await interceptorWasm.fetch(url, options)) as Response;
      } catch (error) {
        if (error instanceof Error) {
          span.recordException(error);
        } else {
          span.recordException(new Error(String(error)));
        }
        throw error;
      } finally {
        // End the span after the WASM function completes, regardless of success or failure
        span.end();
      }
    });
  } else {
    return (await fetch(url, options)) as Response;
  }
}

export async function fetchWithAuth(
  url: string,
  options: RequestInit = {},
): Promise<Response> {
  const authStore = useAuthStore();
  const token = authStore.token;
  const refreshToken = authStore.refreshToken;

  if (!token) {
    sessionStorage.setItem(REDIRECT_AFTER_LOGIN_KEY, window.location.href);
    window.location.replace(SIGN_IN_URL);
    throw new Error("Redirecting to sign-in page");
  }

  options.headers = {
    ...(options.headers || {}),
    Authorization: `Bearer ${token}`,
  };
  options.credentials = "include";

  const response = (await interceptorFetch(url, options)) as Response;

  if (response.status === 401) {
    try {
      const refreshResponse = await interceptorFetch(
        `${API_BASE_URL}${REFRESH_TOKEN_URL}`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ refresh_token: refreshToken }),
        },
      );

      if (refreshResponse.ok) {
        const data = await refreshResponse.json();
        const newToken = data.data.token;

        authStore.setToken(newToken);

        options.headers = {
          ...(options.headers || {}),
          Authorization: `Bearer ${newToken}`,
        };

        return (await interceptorFetch(url, options)) as Response;
      } else {
        authStore.clearToken();
        window.location.replace("/");
      }
    } catch (err) {
      console.error("Error refreshing token", err);
      authStore.clearToken();
      console.error("Token refresh failed.");
    }
  }

  return response as Response;
}

export async function signIn(
  data: Record<string, unknown>,
): Promise<SignInResponse> {
  try {
    const response = await interceptorFetch(`${API_BASE_URL}${SIGN_IN_URL}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      credentials: "include",
      body: JSON.stringify(data),
    });

    const responseData: SignInResponse | { data: string } =
      await response.json();

    if (!response.ok) {
      toast(responseData.data ?? "Sign-in failed", {
        autoClose: 4000,
        type: "error",
        position: toast.POSITION.BOTTOM_RIGHT,
      } as ToastOptions);

      throw new Error(
        typeof responseData.data === "string"
          ? responseData.data
          : "Sign-in failed",
      );
    }

    return await setSignedInUser(responseData);
  } catch (error) {
    console.error("Sign-in failed:", error);
    throw error;
  }
}

export async function setSignedInUser(
  responseData: SignInResponse | { data: string },
) {
  const authStore = useAuthStore();

  if (
    typeof responseData.data === "object" &&
    responseData.data !== null &&
    "token" in responseData.data &&
    "user" in responseData.data
  ) {
    authStore.setToken(responseData.data.token);
    authStore.setUser(responseData.data.user);
    authStore.setRefreshToken(responseData.data.refresh_token);
    const redirectUrl = sessionStorage.getItem(REDIRECT_AFTER_LOGIN_KEY);
    if (redirectUrl) {
      window.location.href = redirectUrl;
      sessionStorage.removeItem(REDIRECT_AFTER_LOGIN_KEY);
    } else {
      window.location.href = "/";
    }

    // Trace user location after sign-in
    try {
      const userLocation = await traceUser();
      if (userLocation?.country_long) {
        authStore.setTrackedLocation(userLocation.country_long);
      }
    } catch (err) {
      console.error("Failed to trace user after sign-in", err);
    }

    return responseData as SignInResponse;
  } else {
    throw new Error(
      typeof responseData.data === "string"
        ? responseData.data
        : "Sign-in failed",
    );
  }
}

type SignUpData = {
  username: string;
  password: string;
};
export const signUpApi = async (data: SignUpData) => {
  const response = await interceptorFetch(`${API_BASE_URL}${SIGN_UP_URL}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    credentials: "include",
    body: JSON.stringify(data),
  });

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(errorData.data || errorData.error || "Sign-up failed");
  }

  return response.json();
};

export const changePassword = async (
  old_password: string,
  new_password: string,
): Promise<void> => {
  const response = await fetchWithAuth(
    `${API_BASE_URL}/users/change-password`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ old_password, new_password }),
    },
  );

  if (!response.ok) {
    const errorData = await response.json();
    throw new Error(
      errorData.data || errorData.error || "Change password failed",
    );
  }
};
