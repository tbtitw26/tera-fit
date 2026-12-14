// The order form (/dashboard) and the package checkout are open to guests:
// the account is created on the payment step.
export const authRoutes = [
    "/profile",
    "/my-program",
];

export const disallowedRoutes = ["/sign-in", "/sign-up"];
