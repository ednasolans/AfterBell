import { supabase } from "@/lib/supabase";

// Push token of this device (#162). The app writes it only with
// register_push_token(), after the user turns notifications on; turning them
// off deletes it, so notify-new-activity never reaches this device.

export type PushPlatform = "ios" | "android";

export async function registerPushToken(
  token: string,
  platform: PushPlatform,
): Promise<void> {
  const { error } = await supabase.rpc("register_push_token", {
    p_token: token,
    p_platform: platform,
  });
  if (error) {
    throw new Error(error.message);
  }
}

export async function removePushToken(token: string): Promise<void> {
  const { error } = await supabase
    .from("push_tokens")
    .delete()
    .eq("token", token);
  if (error) {
    throw new Error(error.message);
  }
}

export async function hasPushToken(token: string): Promise<boolean> {
  const { data, error } = await supabase
    .from("push_tokens")
    .select("id")
    .eq("token", token)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data !== null;
}