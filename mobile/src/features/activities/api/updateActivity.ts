import { type ActivityForm } from "../types";
import { saveActivity } from "./saveActivity";

export type UpdateActivityInput = {
  id: string;
  form: ActivityForm;
  // The photo saved before this change, to delete it if it is replaced
  previousPhotoPath: string | null;
};

export async function updateActivity({
  id,
  form,
  previousPhotoPath,
}: UpdateActivityInput): Promise<void> {
  await saveActivity(id, form, previousPhotoPath);
}
