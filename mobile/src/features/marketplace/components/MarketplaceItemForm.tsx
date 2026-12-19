import { useTranslation } from "react-i18next";
import { ScrollView, StyleSheet, Text } from "react-native";

import { FormSubmit } from "@/components/FormSubmit";
import { NumberField } from "@/components/NumberField";
import { PhotosEditor } from "@/components/PhotosEditor";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { categoryOptions } from "@/lib/activityCategories";
import { parseInteger } from "@/lib/numbers";
import { parsePrice } from "@/lib/price";
import { useCategories } from "@/lib/useCategories";
import { type NewPhoto } from "@/lib/photos";
import { hasErrors } from "@/lib/validation";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { photoWithoutBackground } from "../api/removePhotoBackground";
import { useMarketplaceItemForm } from "../hooks/useMarketplaceItemForm";
import { clothingSizeOptions, itemTypeOptions } from "../options";
import { toSaveErrorMessage } from "../saveErrors";
import {
  MARKETPLACE_PHOTOS_BUCKET,
  type MarketplaceItemForm as MarketplaceItemFormValues,
} from "../types";
import { MAX_PHOTOS } from "../validation";
import { AiListingButton } from "./AiListingButton";

type MarketplaceItemFormProps = {
  // Starting values: empty to create, the saved item to edit
  initialForm?: MarketplaceItemFormValues;
  submitLabel: string;
  // Saves the item (e.g. mutateAsync of a mutation); it must throw if saving fails
  onSubmit: (form: MarketplaceItemFormValues) => Promise<unknown>;
  isSaving: boolean;
  // Why the last save failed, or null
  saveError: Error | null;
  onSaved?: () => void;
};

export function MarketplaceItemForm({
  initialForm,
  submitLabel,
  onSubmit,
  isSaving,
  saveError,
  onSaved,
}: Readonly<MarketplaceItemFormProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const categories = useCategories();
  const { form, updateField, fillEmptyFields, errors, submit } =
    useMarketplaceItemForm({ initialForm, onSubmit });
  // Only to sell a new item, with a photo just picked (#187)
  const newPhoto = initialForm
    ? undefined
    : form.photos.find((photo): photo is NewPhoto => photo.kind === "new");

  async function handleSave() {
    if (await submit()) {
      onSaved?.();
    }
  }

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>{t("secondHand").toUpperCase()}</Text>
      <Text style={styles.title} accessibilityRole="header">
        {initialForm ? t("editYourItem") : t("sellAnItem")}
      </Text>

      <PhotosEditor
        photos={form.photos}
        onChange={(photos) => updateField("photos", photos)}
        title={t("itemPhotos")}
        help={t("photosHelp", { max: MAX_PHOTOS })}
        max={MAX_PHOTOS}
        bucket={MARKETPLACE_PHOTOS_BUCKET}
        error={errors.photos}
        removeBackground={photoWithoutBackground}
      />
      {newPhoto ? (
        <AiListingButton photo={newPhoto} onSuggestion={fillEmptyFields} />
      ) : null}

      <TextField
        label={t("title")}
        value={form.title}
        onChangeText={(text) => updateField("title", text)}
        error={errors.title}
      />
      <TextField
        label={t("description")}
        value={form.description}
        onChangeText={(text) => updateField("description", text)}
        error={errors.description}
        multiline
      />
      <NumberField
        label={t("priceInEuros")}
        value={form.price}
        onChange={(value) => updateField("price", value)}
        parse={parsePrice}
        keyboardType="decimal-pad"
        placeholder={t("zeroToGiveItAway")}
        error={errors.price}
      />
      <Select
        label={t("category")}
        placeholder={t("chooseACategory")}
        options={categoryOptions(categories.data)}
        value={form.category}
        onChange={(value) => updateField("category", value)}
        error={errors.category}
      />
      <Select
        label={t("itemType")}
        placeholder={t("chooseAType")}
        options={itemTypeOptions()}
        value={form.type}
        onChange={(value) => updateField("type", value)}
        error={errors.type}
      />
      {form.type === "clothing" ? (
        <Select
          label={t("clothingSize")}
          placeholder={t("chooseASize")}
          options={clothingSizeOptions()}
          value={form.clothingSize}
          onChange={(value) => updateField("clothingSize", value)}
          error={errors.clothingSize}
        />
      ) : null}
      {form.type === "footwear" ? (
        <NumberField
          label={t("shoeSizeEu")}
          value={form.shoeSize}
          onChange={(value) => updateField("shoeSize", value)}
          parse={parseInteger}
          error={errors.shoeSize}
        />
      ) : null}

      <FormSubmit
        label={submitLabel}
        onPress={handleSave}
        isSaving={isSaving}
        hasFieldErrors={hasErrors(errors)}
        saveError={toSaveErrorMessage(saveError)}
      />
    </ScrollView>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: {
      padding: 20,
      paddingBottom: 8,
      backgroundColor: colors.background,
    },
    eyebrow: {
      color: colors.primaryDark,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1,
    },
    title: {
      color: colors.text,
      fontSize: 28,
      fontWeight: "800",
      marginTop: 4,
      marginBottom: 20,
    },
  });
