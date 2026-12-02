import { tr } from "@/lib/i18n/i18n";
import { supabase } from "@/lib/supabase";

// Id of the logged-in user, or an error if there is no session
export async function currentUserId(): Promise<string> {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new Error(tr("youMustBeLoggedInToManage"));
  }
  return user.id;
}
