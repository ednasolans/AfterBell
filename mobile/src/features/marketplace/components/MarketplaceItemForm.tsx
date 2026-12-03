import { ScrollView, StyleSheet, Text } from "react-native";

import { FormSubmit } from "@/components/FormSubmit";
import { NumberField } from "@/components/NumberField";
import { Select, type SelectOption } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { categoryOptions } from "@/lib/activityCategories";
import { parseInteger } from "@/lib/numbers";
import { parsePrice } from "@/lib/price";
import { useCategories } from "@/lib/useCategories";
import { hasErrors } from "@/lib/validation";
import { colors } from "@/theme/colors";

import { useMarketplaceItemForm } from "../hooks/useMarketplaceItemForm";
import { toSaveErrorMessage } from "../saveErrors";
import {
  CLOTHING_SIZE_LABELS,
  CLOTHING_SIZES,
  MARKETPLACE_ITEM_TYPE_LABELS,
  MARKETPLACE_ITEM_TYPES,
  type ClothingSize,
  type MarketplaceItemForm as MarketplaceItemFormValues,
  type MarketplaceItemType,
} from "../types";
import { PhotosEditor } from "./PhotosEditor";

const TYPE_OPTIONS: SelectOption<MarketplaceItemType>[] =
  MARKETPLACE_ITEM_TYPES.map((type) => ({
    value: type,
    label: MARKETPLACE_ITEM_TYPE_LABELS[type],
  }));

const CLOTHING_SIZE_OPTIONS: SelectOption<ClothingSize>[] = CLOTHING_SIZES.map(
  (size) => ({
    value: size,
    label: CLOTHING_SIZE_LABELS[size],
  }),
);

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
}: MarketplaceItemFormProps) {
  const categories = useCategories();
  const { form, updateField, errors, submit } = useMarketplaceItemForm({
    initialForm,
    onSubmit,
  });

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
      <Text style={styles.eyebrow}>SECOND-HAND</Text>
      <Text style={styles.title} accessibilityRole="header">
        {initialForm ? "Edit your item" : "Sell an item"}
      </Text>

      <PhotosEditor
        photos={form.photos}
        onChange={(photos) => updateField("photos", photos)}
        error={errors.photos}
      />

      <TextField
        label="Title"
        value={form.title}
        onChangeText={(text) => updateField("title", text)}
        error={errors.title}
      />
      <TextField
        label="Description"
        value={form.description}
        onChangeText={(text) => updateField("description", text)}
        error={errors.description}
        multiline
      />
      <NumberField
        label="Price (€)"
        value={form.price}
        onChange={(value) => updateField("price", value)}
        parse={parsePrice}
        keyboardType="decimal-pad"
        placeholder="0 to give it away"
        error={errors.price}
      />
      <Select
        label="Category"
        placeholder="Choose a category"
        options={categoryOptions(categories.data)}
        value={form.category}
        onChange={(value) => updateField("category", value)}
        error={errors.category}
      />
      <Select
        label="Type"
        placeholder="Choose a type"
        options={TYPE_OPTIONS}
        value={form.type}
        onChange={(value) => updateField("type", value)}
        error={errors.type}
      />
      {form.type === "clothing" ? (
        <Select
          label="Clothing size"
          placeholder="Choose a size"
          options={CLOTHING_SIZE_OPTIONS}
          value={form.clothingSize}
          onChange={(value) => updateField("clothingSize", value)}
          error={errors.clothingSize}
        />
      ) : null}
      {form.type === "footwear" ? (
        <NumberField
          label="Shoe size (EU)"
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

const styles = StyleSheet.create({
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
