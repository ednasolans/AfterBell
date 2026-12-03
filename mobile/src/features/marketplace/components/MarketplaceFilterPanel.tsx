import { useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { toggleItemInArray } from "@/lib/arrays";
import { useCategories } from "@/lib/useCategories";
import { useCategoryLabels } from "@/lib/useCategoryLabels";
import { colors } from "@/theme/colors";

import { changeTypeFilter } from "../filters";
import { useMarketplaceMaxPrice } from "../hooks/useMarketplaceMaxPrice";
import {
  CLOTHING_SIZE_OPTIONS,
  ITEM_TYPE_OPTIONS,
  SHOE_SIZE_OPTIONS,
} from "../options";
import { NO_MARKETPLACE_FILTERS, type MarketplaceFilters } from "../types";
import { OptionList } from "./OptionList";
import { PriceRangeField } from "./PriceRangeField";
import { SizeGrid } from "./SizeGrid";

type MarketplaceFilterPanelProps = {
  // The filters applied now: the draft starts from them
  filters: MarketplaceFilters;
  onApply: (filters: MarketplaceFilters) => void;
};

// The filters of the search, all visible. Nothing changes in the results until
// "Apply filters" is pressed. It is mounted only while it is open, so its draft
// always starts from the applied filters.
export function MarketplaceFilterPanel({
  filters,
  onApply,
}: Readonly<MarketplaceFilterPanelProps>) {
  const [draft, setDraft] = useState(filters);
  const categories = useCategories();
  const { options: categoryOptions } = useCategoryLabels();
  const maxPrice = useMarketplaceMaxPrice();

  return (
    <View style={styles.panel}>
      <OptionList
        title="Sport"
        options={categoryOptions(categories.data)}
        selected={draft.categories}
        onPress={(category) =>
          setDraft({
            ...draft,
            categories: toggleItemInArray(draft.categories, category),
          })
        }
        multiple
      />
      <OptionList
        title="Type"
        options={ITEM_TYPE_OPTIONS}
        selected={draft.type === null ? [] : [draft.type]}
        onPress={(type) =>
          setDraft(changeTypeFilter(draft, type === draft.type ? null : type))
        }
        multiple={false}
      />
      {draft.type === "clothing" ? (
        <SizeGrid
          title="Clothing size"
          options={CLOTHING_SIZE_OPTIONS}
          selected={draft.clothingSize}
          onChange={(clothingSize) => setDraft({ ...draft, clothingSize })}
        />
      ) : null}
      {draft.type === "footwear" ? (
        <SizeGrid
          title="Shoe size (EU)"
          options={SHOE_SIZE_OPTIONS}
          selected={draft.shoeSize === null ? null : String(draft.shoeSize)}
          onChange={(size) =>
            setDraft({
              ...draft,
              shoeSize: size === null ? null : Number(size),
            })
          }
        />
      ) : null}
      {/* The prices load on their own, so a failure does not block the rest */}
      {maxPrice.isPending ? (
        <ActivityIndicator accessibilityLabel="Loading prices" />
      ) : null}
      {maxPrice.isError ? (
        <View>
          <Text style={styles.error}>Prices could not be loaded.</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => maxPrice.refetch()}
          >
            <Text style={styles.retry}>Try again</Text>
          </Pressable>
        </View>
      ) : null}
      {maxPrice.isSuccess && maxPrice.data ? (
        <PriceRangeField
          top={maxPrice.data}
          priceMin={draft.priceMin}
          priceMax={draft.priceMax}
          onChange={(range) => setDraft({ ...draft, ...range })}
        />
      ) : null}
      <View style={styles.buttons}>
        <Pressable
          accessibilityRole="button"
          onPress={() => setDraft(NO_MARKETPLACE_FILTERS)}
          style={[styles.button, styles.resetButton]}
        >
          <Text style={styles.resetText}>Reset</Text>
        </Pressable>
        <Pressable
          accessibilityRole="button"
          onPress={() => onApply(draft)}
          style={[styles.button, styles.applyButton]}
        >
          <Text style={styles.applyText}>Apply filters</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 14,
    padding: 16,
    gap: 16,
    marginBottom: 12,
  },
  error: { color: colors.danger },
  retry: { color: colors.primaryDark, fontWeight: "700", marginTop: 4 },
  buttons: { flexDirection: "row", gap: 8 },
  button: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: "center",
  },
  resetButton: {
    backgroundColor: colors.surface,
    borderWidth: 1,
    borderColor: colors.border,
  },
  resetText: { color: colors.primaryDark, fontSize: 16, fontWeight: "700" },
  applyButton: { backgroundColor: colors.primary },
  applyText: { color: colors.white, fontSize: 16, fontWeight: "700" },
});
