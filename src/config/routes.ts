/**
 * Registry đường dẫn — tách riêng khỏi dữ liệu menu, đúng như
 * app/config/routes/index.js của bản gốc. Mọi nơi tham chiếu route
 * qua object này thay vì hardcode chuỗi.
 */
export const routes = {
  dashboard: "/dashboard",

  users: {
    index: "/users",
    customers: {
      index: "/users/customers",
      detail: (id: string) => `/users/customers/${id}`,
    },
    admins: {
      index: "/users/admins",
      new: "/users/admins/new",
      detail: (id: string) => `/users/admins/${id}`,
    },
    roles: {
      index: "/users/roles",
    },
  },

  products: {
    index: "/products",
    new: "/products/new",
    detail: (id: string) => `/products/${id}`,
    categories: "/products/categories",
    brands: "/products/brands",
    attributes: "/products/attributes",
  },

  campaigns: {
    index: "/campaigns",
    carousels: "/campaigns/carousels",
    tiktok: "/campaigns/tiktok",
    siteInfo: "/campaigns/site-info",
    pages: {
      index: "/campaigns/pages",
      new: "/campaigns/pages/new",
      detail: (id: string) => `/campaigns/pages/${id}`,
    },
  },

  orders: {
    index: "/orders",
    detail: (id: string) => `/orders/${id}`,
  },

  pos: "/pos",

  pcBuilds: {
    index: "/pc-builds",
    new: "/pc-builds/new",
    detail: (id: string) => `/pc-builds/${id}`,
  },

  warehouse: {
    index: "/warehouse",
    stockIn: "/warehouse/stock-in",
    stockOut: "/warehouse/stock-out",
    labels: "/warehouse/labels",
  },

  posts: {
    index: "/posts",
    new: "/posts/new",
    detail: (id: string) => `/posts/${id}`,
  },

  activityLogs: "/activity-logs",

  settings: {
    notifications: "/settings/notifications",
    payments: "/settings/payments",
    apiKeys: "/settings/api-keys",
  },

  auth: {
    login: "/login",
  },
} as const;

export default routes;
