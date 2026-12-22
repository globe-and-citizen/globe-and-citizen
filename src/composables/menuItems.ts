import userIcon from "@/assets/icons/user.svg";
import settings from "@/assets/icons/settings.svg";
import password from "@/assets/icons/lock.svg";
import articles from "@/assets/icons/articles.svg";
import journals from "@/assets/icons/journals.svg";
import priceTrackerGraph from "@/assets/icons/graph-chart-data.svg";
import analyticsGraph from "@/assets/icons/graph-analytics-business.svg";
import correlationGraph from "@/assets/icons/graph-correlation.svg";
import table from "@/assets/icons/table.svg";
import jupyter from "@/assets/icons/logo-jupyter.svg";

export const profileMenuItems = [
  {
    section: "Profile",
    icon: userIcon,
    title: "Public view",
    url: "/public-view",
  },
  {
    section: "Profile",
    icon: settings,
    title: "Profile settings",
    url: "/profile-settings",
  },
  {
    section: "Profile",
    icon: password,
    title: "Change password",
    url: "/change-password",
  },
  {
    section: "Studio",
    icon: articles,
    title: "Write Prediction",
    url: "/create",
  },
  {
    section: "Studio",
    icon: articles,
    title: "My Predictions",
    url: "/articles",
  },
  {
    section: "Studio",
    icon: articles,
    title: "My Viewpoints",
    url: "/my-articles",
  },
  {
    section: "Tools",
    icon: analyticsGraph,
    title: "Analyst Board",
    url: "/analyst-board",
    summary:
      "Compare your belief with an order-book-implied Beta distribution for one outcome.",
  },
  {
    section: "Tools",
    icon: priceTrackerGraph,
    title: "Polymarket price alerts",
    url: "/polymarket-price-tracker",
    summary: "Get a Telegram message when a selected Polymarket price reaches your target.",
  },
  {
    section: "Tools",
    icon: analyticsGraph,
    title: "CSV Builder",
    url: "/csv-builder",
    summary: "Build downloadable CSV datasets from Polymarket market history.",
  },
  {
    section: "Tools",
    icon: correlationGraph,
    title: "Price Correlation graph",
    url: "/correlation-graph",
    summary:
      "Compare historical price relationships between selected Polymarket outcomes.",
  },
  {
    section: "Tools",
    icon: table,
    title: "Max contingency table",
    url: "/max-contingency-table",
    summary:
      "Analyze outcome combinations using maximum contingency table calculations.",
  },
  {
    section: "Tools",
    icon: jupyter,
    title: "JupyterLite",
    url: "/jupyterlite",
    summary: "Open JupyterLite notebooks for deeper market data analysis.",
  },
];

export const serviceMenuItems = [
  { section: "Services", title: "Analyst Board", url: "/analyst-board" },
  {
    section: "Services",
    title: "Polymarket price alerts",
    url: "/polymarket-price-tracker",
  },
  {
    section: "Services",
    title: "CSV Builder",
    url: "/csv-builder",
  },
  {
    section: "Services",
    title: "Polymarket correlation graph",
    url: "/correlation-graph",
  },
  {
    section: "Services",
    title: "Max contingency table",
    url: "/max-contingency-table",
  },
  {
    section: "Services",
    icon: journals,
    title: "JupyterLite",
    url: "/jupyterlite",
  },
];

export const menuItems = [...profileMenuItems, ...serviceMenuItems];
