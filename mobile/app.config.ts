import { type ConfigContext, type ExpoConfig } from "expo/config";

// google-services.json is not committed (public repo). EAS builds receive it
// through the file environment variable GOOGLE_SERVICES_JSON (#157); local
// builds use the file in this folder.
export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name: config.name ?? "AfterBell",
  slug: config.slug ?? "afterbell",
  android: {
    ...config.android,
    googleServicesFile:
      process.env.GOOGLE_SERVICES_JSON ?? "./google-services.json",
  },
});