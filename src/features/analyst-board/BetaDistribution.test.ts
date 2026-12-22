// @vitest-environment happy-dom
import { mount } from "@vue/test-utils";
import { describe, expect, it, vi } from "vitest";
import BetaDistribution from "./BetaDistribution.vue";
import { analystBeta } from "./beta";

vi.mock("vue-echarts", () => ({ default: { template: "<div />" } }));

describe("endpoint distribution labels", () => {
  for (const mean of [0, 1]) {
    it(`shows the small positive parameter at endpoint ${mean} instead of zero`, () => {
      const wrapper = mount(BetaDistribution, {
        props: { summary: analystBeta(mean, 0), name: "Your belief" },
      });
      expect(wrapper.text()).toContain("2.000e-8");
      expect(wrapper.text()).not.toContain("α=0.000");
      expect(wrapper.text()).not.toContain("β=0.000");
      wrapper.unmount();
    });
  }
});
