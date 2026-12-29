import { type Infer, v, type VString } from "convex/values";

// https://docs.expo.dev/push-notifications/sending-notifications/#message-request-format
export const notificationFields = {
  _contentAvailable: v.optional(v.boolean()),
  data: v.optional(v.any()),
  title: v.optional(v.string()),
  body: v.optional(v.string()),
  ttl: v.optional(v.number()),
  expiration: v.optional(v.number()),
  priority: v.optional(
    v.union(v.literal("default"), v.literal("normal"), v.literal("high")),
  ),
  subtitle: v.optional(v.string()),
  sound: v.optional(v.union(v.string(), v.null())),
  badge: v.optional(v.number()),
  interruptionLevel: v.optional(
    v.union(
      v.literal("active"),
      v.literal("critical"),
      v.literal("passive"),
      v.literal("time-sensitive"),
    ),
  ),
  channelId: v.optional(v.string()),
  categoryId: v.optional(v.string()),
  mutableContent: v.optional(v.boolean()),
  collapseId: v.optional(v.string()),
  tag: v.optional(v.string()),
  contentAvailable: v.optional(v.boolean()),
  targetContentId: v.optional(v.string()),
  relevanceScore: v.optional(v.number()),
  filterCriteria: v.optional(v.string()),
  icon: v.optional(v.string()),
  threadId: v.optional(v.string()),
};

/**
 * Notification fields for push notifications.
 */
export type NotificationFields = {
  /**
   * iOS Only
   *
   * @deprecated Use `contentAvailable`, which takes precedence if both are set.
   */
  _contentAvailable?: boolean;

  /**
   * iOS Only
   *
   * When this is set to true, the notification will cause the iOS app to start in the background to run a background task.
   * Your app needs to be configured to support this. Maps to aps.content-available.
   */
  contentAvailable?: boolean;

  /**
   * Android and iOS
   *
   * A JSON object delivered to your app. It may be up to about 4KiB;
   * the total notification payload sent to Apple and Google must be at most 4KiB or else you will get a "Message Too Big" error.
   */
  data?: any;

  /**
   * Android and iOS
   *
   * The title to display in the notification. Often displayed above the notification body.
   * Maps to AndroidNotification.title and aps.alert.title.
   */
  title: string;

  /**
   * Android and iOS
   *
   * The message to display in the notification. Maps to AndroidNotification.body and aps.alert.body.
   */
  body?: string;

  /**
   * Android and iOS
   *
   * Time to Live: the number of seconds for which the message may be kept around for redelivery
   * if it hasn't been delivered yet. Defaults to undefined to use the respective defaults of each provider
   * (1 month for Android/FCM as well as iOS/APNs).
   */
  ttl?: number;

  /**
   * Android and iOS
   *
   * Timestamp since the Unix epoch specifying when the message expires.
   * Same effect as ttl (ttl takes precedence over expiration).
   */
  expiration?: number;

  /**
   * Android and iOS
   *
   * The delivery priority of the message.
   * Specify default or omit this field to use the default priority on each platform ("normal" on Android and "high" on iOS).
   */
  priority?: "default" | "normal" | "high";

  /**
   * iOS Only
   *
   * The subtitle to display in the notification below the title.
   * Maps to aps.alert.subtitle.
   */
  subtitle?: string;

  /**
   * iOS Only
   *
   * Play a sound when the recipient receives this notification. Specify default to play the device's default notification sound,
   * or omit this field to play no sound. Custom sounds need to be configured via the config plugin and
   * then specified including the file extension. Example: bells_sound.wav.
   */
  sound?: string | null;

  /**
   * iOS Only
   *
   * Number to display in the badge on the app icon. Specify zero to clear the badge.
   */
  badge?: number;

  /**
   * iOS Only
   *
   * The importance and delivery timing of a notification.
   * The string values correspond to the UNNotificationInterruptionLevel enumeration cases.
   */
  interruptionLevel?: "active" | "critical" | "passive" | "time-sensitive";

  /**
   * Android Only
   *
   * ID of the Notification Channel through which to display this notification.
   * If an ID is specified but the corresponding channel does not exist on the device (that has not yet been created by your app),
   * the notification will not be displayed to the user.
   */
  channelId?: string;

  /**
   * Android and iOS
   *
   * ID of the notification category that this notification is associated with.
   */
  categoryId?: string;

  /**
   * iOS Only
   *
   * Specifies whether this notification can be intercepted by the client app.
   * Defaults to false.
   */
  mutableContent?: boolean;

  /**
   * Android and iOS
   *
   * An identifier for collapsing notifications. On Android, this only coalesces
   * messages in transit (maps to the FCM collapse_key); use tag to also replace
   * notifications already displayed on the device. On iOS, this both coalesces
   * messages in transit and replaces already-displayed notifications
   * (maps to apns-collapse-id).
   */
  collapseId?: string;

  /**
   * Android Only
   *
   * An identifier for replacing notifications already displayed on the device.
   * If the device is already showing a notification with the same tag, the new
   * notification replaces it. Maps to the FCM notification.tag field.
   */
  tag?: string;

  /**
   * Android and iOS
   *
   * An identifier for visually grouping notifications. Notifications with the
   * same threadId are stacked into one group; none is replaced or removed.
   * On iOS, maps to aps.thread-id. On Android, grouping only applies to
   * notifications that expo-notifications 58.1.1 or later presents.
   */
  threadId?: string;

  /**
   * iOS Only
   *
   * The identifier of the window brought forward. Maps to aps.target-content-id.
   */
  targetContentId?: string;

  /**
   * iOS Only
   *
   * A score between 0 and 1 that the system uses to pick which notification to
   * feature in a summary. Higher is more relevant. Maps to aps.relevance-score.
   * Sending throws a ConvexError if it is out of range.
   */
  relevanceScore?: number;

  /**
   * iOS Only
   *
   * The criteria the system evaluates to determine if it displays the
   * notification in the current Focus. Maps to aps.filter-criteria.
   */
  filterCriteria?: string;

  /**
   * Android Only
   *
   * The notification's icon: the name of an Android drawable resource.
   * Defaults to the icon specified in the config plugin.
   */
  icon?: string;
};

export const vNotificationStatus = v.union(
  v.literal("awaiting_delivery"),
  v.literal("in_progress"),
  v.literal("delivered"),
  v.literal("needs_retry"),
  v.literal("failed"),
  v.literal("maybe_delivered"),
  v.literal("unable_to_deliver"),
);
export type NotificationStatus = Infer<typeof vNotificationStatus>;

export type NotificationId = string & { __isNotificationId: true };
export const vNotificationId = v.string() as VString<NotificationId>;

export const vRuntimeConfig = v.object({
  initialBackoffMs: v.number(),
  retryAttempts: v.number(),
});
export type RuntimeConfig = Infer<typeof vRuntimeConfig>;

export const SEGMENT_MS = 125;
export const BASE_BATCH_DELAY = 250;
export const BATCH_SIZE = 100;
export const EXPO_ONE_CALL_EVERY_MS = 200;
export const MESSAGE_RETRY_BACKOFF_BASE = 2;
export const MAX_MESSAGE_RETRY_DELAY_MS = 15 * 60 * 1000;

export function getSegment(now: number) {
  return Math.floor(now / SEGMENT_MS);
}

export function getFutureSegment(now: number, delayMs: number) {
  return Math.floor((now + delayMs + SEGMENT_MS - 1) / SEGMENT_MS);
}

export function getDelayUntilSegment(now: number, segment: number) {
  return Math.max(0, segment * SEGMENT_MS - now);
}

export const DEFAULT_RUNTIME_CONFIG: RuntimeConfig = {
  initialBackoffMs: 500,
  retryAttempts: 5,
};
