/**
 * Feature flags from the environment.
 *
 * Set DISABLED_FEATURES to a comma-separated list of feature keys to turn
 * them off without a deploy, for example:
 *   DISABLED_FEATURES=transfers,gifting
 */
export default class FeatureFlagService {
  /** Returns true when the feature key is in DISABLED_FEATURES. */
  static async isDisabled(featureKey: string): Promise<boolean> {
    const disabled = (process.env.DISABLED_FEATURES || "")
      .split(",")
      .map((key) => key.trim().toLowerCase())
      .filter(Boolean);

    return disabled.includes(featureKey.trim().toLowerCase());
  }
}
