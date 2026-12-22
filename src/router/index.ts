import HomeView from "../views/Home/HomeView.vue";
import AboutView from "../views/AboutView.vue";
import SignInView from "../views/SignInView.vue";
import SignUpView from "../views/SignUpView.vue";
import BecomeAContributorView from "../views/BecomeAContributorView.vue";
import TrendingView from "../views/TrendingView.vue";
import AdvertisementView from "../views/AdvertisementView.vue";
import PostView from "../views/NewsPost/PostView.vue";
import OpinionView from "../views/Opinion/OpinionView.vue";
import ProfilePageView from "../views/ProfilePageView.vue";
import { createRouter, createWebHistory } from "vue-router";
import { useAuthStore } from "../store/authStore";
import { REDIRECT_AFTER_LOGIN_KEY } from "@/api/constants";
import PublicLayout from "../layouts/PublicLayout.vue";
import AdminLayout from "../layouts/AdminLayout.vue";
import AdminDashboard from "@/views/AdminPanel/AdminDashboard.vue";
import UsersManagement from "@/views/AdminPanel/UsersManagement.vue";
import NewsManagement from "@/views/AdminPanel/NewsManagement.vue";
import PostedNews from "@/views/AdminPanel/PostedNews.vue";
import OpinionStatsView from "@/views/OpinionStatsView.vue";
import WriteOpinionView from "@/views/WriteOpinionView.vue";
import PublicView from "@/views/UserProfile/PublicView.vue";
import ProfileSettingsView from "@/views/UserProfile/ProfileSettingsView.vue";
import MobileProfileMenuView from "@/views/UserProfile/MobileProfileMenuView.vue";
import UserOpinionsView from "@/views/UserProfile/UserOpinionsView.vue";
import Markets from "@/views/Markets.vue";
import CreateArticle from "@/views/UserProfile/CreateArticle.vue";
import UserNewsView from "@/views/UserProfile/UserNewsView.vue";
import PredictionsView from "@/views/PredictionsView.vue";
import ChangePasswordView from "@/views/UserProfile/ChangePasswordView.vue";
import PolymarketAnalytics from "@/views/UserProfile/PolymarketAnalytics.vue";
import PolymarketPriceTracker from "@/views/UserProfile/PolymarketPriceTracker.vue";
// import CorrelationGraphView from "@/views/UserProfile/CorrelationGraphView.vue";
// import ServicesPageView from "@/views/ServicesPageView.vue";
// import LiveFeedView from "@/views/LiveNewsFeed/LiveFeedView.vue";
import MaxContingencyTableView from "@/views/UserProfile/MaxContingencyTableView.vue";
import NotebooksView from "@/views/UserProfile/NotebooksView.vue";
import HistoricalCorrelationGraphView from "@/views/UserProfile/HistoricalCorrelationGraphView.vue";

const routes = [
  {
    path: "/",
    component: PublicLayout,
    children: [
      { path: "", component: HomeView },
      // {
      //   path: "",
      //   component: ServicesPageView,
      //   children: [
      //     {
      //       path: "polymarket-analytics",
      //       name: "PolymarketAnalyticsView",
      //       component: PolymarketAnalytics,
      //       meta: { requiresAuth: true },
      //     },
      //     {
      //       path: "correlation-graph",
      //       name: "CorrelationGraphView",
      //       component: CorrelationGraphView,
      //       meta: { requiresAuth: true, fullWidth: true },
      //     },
      //     {
      //       path: "max-contingency-table",
      //       name: "MaxContingencyTableView",
      //       component: MaxContingencyTableView,
      //       meta: { requiresAuth: true, fullWidth: true },
      //     },
      //     {
      //       path: "notebooks",
      //       name: "NotebooksView",
      //       component: () => import("@/views/UserProfile/NotebooksView.vue"),
      //       meta: { requiresAuth: true, fullWidth: true },
      //     },
      //   ],
      // },
      {
        path: "trending",
        component: TrendingView,
      },
      { path: "about-us", component: AboutView },
      { path: "predictions", component: Markets },
      {
        path: "viewpoints",
        component: PredictionsView,
        name: "ViewpointsPage",
      },
      { path: "become-a-contributor", component: BecomeAContributorView },
      { path: "sign-in", component: SignInView },
      { path: "sign-up", component: SignUpView },
      {
        path: "post/:id",
        name: "PostView",
        component: PostView,
        props: true,
      },
      {
        path: "post/:id/write",
        name: "WriteOpinionView",
        component: WriteOpinionView,
        props: true,
        meta: { requiresAuth: true },
      },
      {
        path: "post/:id/:opinionId",
        name: "PostEntryView",
        component: OpinionView,
        props: true,
      },
      {
        path: "post/:id/:opinionId/stats",
        name: "OpinionStatsView",
        component: OpinionStatsView,
        props: true,
      },
      {
        path: "post/:id/stats",
        name: "PostStatsView",
        component: () => import("@/views/OpinionStatsView.vue"),
        props: true,
      },
      { path: "advertisement/:id", component: AdvertisementView },
      {
        path: "profile",
        component: ProfilePageView,
        children: [
          {
            path: "",
            redirect: "/profile/public-view",
          },
          { path: "public-view", component: PublicView },
          { path: ":id", component: PublicView },
          { path: "profile-menu", component: MobileProfileMenuView },
          {
            path: "analyst-board",
            component: () => import("@/features/analyst-board/AnalystBoard.vue"),
            meta: { requiresAuth: true },
          },
          { path: "profile-settings", component: ProfileSettingsView },
          { path: "change-password", component: ChangePasswordView },
          { path: "saved-articles", component: PublicView },
          { path: "subscriptions", component: PublicView },
          { path: "notifications", component: PublicView },
          { path: "my-articles", component: UserOpinionsView },
          { path: "articles", component: UserNewsView },
          { path: "create", component: CreateArticle },
          { path: "my-comments", component: PublicView },
          {
            path: "polymarket-price-tracker",
            component: PolymarketPriceTracker,
          },
          {
            path: "csv-builder",
            component: PolymarketAnalytics,
          },
          // {
          //   path: "correlation-graph",
          //   component: CorrelationGraphView,
          // },
          {
            path: "correlation-graph",
            component: HistoricalCorrelationGraphView,
          },
          {
            path: "jupyterlite",
            component: NotebooksView,
          },
          {
            path: "max-contingency-table",
            component: MaxContingencyTableView,
          },
        ],
      },
      // { path: "viewpoints", component: PredictionsView, name: "ViewpointsPage" },
    ],
  },
  {
    path: "/admin",
    component: AdminLayout,
    meta: { requiresAdmin: true },
    children: [
      {
        path: "",
        redirect: "/admin/home",
      },
      { path: "home", component: AdminDashboard },
      { path: "users", component: UsersManagement },
      { path: "news-processor", component: NewsManagement },
      { path: "posted-news", component: PostedNews },
      // { path: "search", component: SearchView },
      // { path: "settings", component: SettingsView },
    ],
  },
  {
    path: "/link-wallet",
    name: "LinkWalletView",
    component: () => import("@/views/LinkWalletView.vue"),
    meta: { requiresAuth: true },
  },
];

export const router = createRouter({
  history: createWebHistory(),
  routes,
});

// Restrict /sign-in and /sign-up for logged-in users
router.beforeEach((to, _, next) => {
  const authStore = useAuthStore();
  const isLoggedIn = authStore.isUserAuthenticated;
  const isAdmin = authStore.user?.role.name === "admin";

  const featureFlag = to.meta.requiresFeatureFlag as string | undefined;
  if (featureFlag) {
    if (to.query[featureFlag] !== "true") {
      return next({ path: "/profile" });
    }
  }

  if (isLoggedIn && (to.path === "/sign-in" || to.path === "/sign-up")) {
    next({ path: "/" });
  } else if (to.matched.some((record) => record.meta.requiresAdmin)) {
    if (!isLoggedIn) {
      next({ path: "/sign-in" });
    } else if (!isAdmin) {
      next({ path: "/" });
    } else {
      next();
    }
  } else if (to.matched.some((record) => record.meta.requiresAuth)) {
    if (isLoggedIn) {
      next();
    } else {
      sessionStorage.setItem(REDIRECT_AFTER_LOGIN_KEY, to.fullPath);
      next({ path: "/sign-in" });
    }
  } else if (
    (!isLoggedIn && to.path === "/profile") ||
    (!isLoggedIn && to.path?.startsWith("/profile/"))
  ) {
    next({ path: "/sign-in" });
  } else {
    next();
  }
});

// export const router = createRouter({
//   history: createWebHistory(),
//   routes,
// });

// router.beforeEach((to, _, next) => {
//   const authStore = useAuthStore();
//   const isLoggedIn = authStore.isUserAuthenticated;
//   const isAdmin = authStore.user?.role === "admin"; // Adjust to match your data

//   if (isLoggedIn && (to.path === "/sign-in" || to.path === "/sign-up")) {
//     next({ path: "/" });
//   } else if (!isLoggedIn && to.meta.requiresAdmin) {
//     next({ path: "/sign-in" });
//   } else if (to.meta.requiresAdmin && !isAdmin) {
//     next({ path: "/" }); // redirect non-admins from admin panel
//   } else if (!isLoggedIn && to.path === "/profile") {
//     next({ path: "/sign-in" });
//   } else {
//     next();
//   }
// });
