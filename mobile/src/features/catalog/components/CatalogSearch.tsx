import { useTranslation } from "react-i18next";
import {
  type ReactElement,
  type Ref,
  useImperativeHandle,
  useRef,
  useState,
} from "react";
import { StyleSheet, Text, type TextInputInstance, View } from "react-native";

import { FilterBar } from "@/components/filters/FilterBar";
import { SearchBar } from "@/components/SearchBar";
import { SegmentedControl } from "@/components/SegmentedControl";
import { type AgeBounds } from "@/lib/ages";
import { useSaveSearchInterests } from "@/features/notifications/hooks/useSaveSearchInterests";
import { toggleItemInArray } from "@/lib/arrays";
import { activeFilterChips } from "@/lib/filterChips";
import { NO_SEARCH_FILTERS } from "@/lib/searchFilters";
import {
  SEARCH_DEBOUNCE_MS,
  trimSearchQuery,
  validateSearchQuery,
} from "@/lib/searchText";
import { useDebouncedValue } from "@/lib/useDebouncedValue";
import { useProfileSearchFilters } from "@/lib/useProfileSearchFilters";
import { type ThemeColors } from "@/theme/palettes";
import { useThemedStyles } from "@/theme/useThemedStyles";

import { type CatalogMode } from "../catalogMode";
import { NO_EVENT_FILTERS } from "../eventFilters";
import { CatalogFilterPanel } from "./CatalogFilterPanel";
import { CatalogList } from "./CatalogList";
import { CategoryShortcuts } from "./CategoryShortcuts";
import { EventTypeShortcuts } from "./EventTypeShortcuts";
import { SearchResults } from "./SearchResults";

// What another part of the screen can ask the search to do (e.g. the
// recommendations when nothing fits the family)
export type CatalogSearchHandle = {
  focusSearch: () => void;
  // Clears the text and the filters, except the age: every activity for it
  showAll: () => void;
};

type CatalogSearchProps = {
  onOpen: (id: string) => void;
  // Ages of the profile the customer is exploring for: they become the age
  // filter each time they change, and the customer can still remove it
  profileAges?: AgeBounds | null;
  // Shown at the top of the list while no text is searched (e.g. the
  // recommendations, which belong to another feature)
  listHeader?: ReactElement;
  ref?: Ref<CatalogSearchHandle>;
};

// The search bar and the filters above the activities: the full list without
// a text or filters, the results of the search otherwise. The text and the
// filters live here, so they are kept while an activity is open (the screen
// stays mounted under it).
export function CatalogSearch({
  onOpen,
  profileAges = null,
  listHeader,
  ref,
}: Readonly<CatalogSearchProps>) {
  const styles = useThemedStyles(createStyles);
  const { t } = useTranslation();
  const [mode, setMode] = useState<CatalogMode>("activities");
  const [eventFilters, setEventFilters] = useState(NO_EVENT_FILTERS);
  const [text, setText] = useState("");
  // The text sent with the keyboard's search key, searched without the pause
  const [submitted, setSubmitted] = useState<string | null>(null);
  const debounced = useDebouncedValue(text, SEARCH_DEBOUNCE_MS);
  const [filters, setFilters] = useProfileSearchFilters(profileAges);
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const inputRef = useRef<TextInputInstance>(null);

  // The categories searched become interests for the notifications (#159)
  useSaveSearchInterests(filters.categories);

  useImperativeHandle(ref, () => ({
    focusSearch: () => inputRef.current?.focus(),
    showAll: () => {
      setText("");
      setSubmitted(null);
      setFilters((current) => ({
        ...NO_SEARCH_FILTERS,
        ageMin: current.ageMin,
        ageMax: current.ageMax,
      }));
    },
  }));

  // The text that is searched: the typed one after a pause, or at once when
  // it was submitted. An empty box shows the full list at once.
  const query =
    trimSearchQuery(text) === "" || text === submitted
      ? trimSearchQuery(text)
      : trimSearchQuery(debounced);
  const invalid = validateSearchQuery(query);
  // An invalid text is not searched, but the filters still are
  const searched = invalid ? "" : query;
  const hasFilters = activeFilterChips(filters).length > 0;
  // Scrolled with the activities, so the filters and the header do not take
  // their space. The search bar stays outside: the list changes when a search
  // starts, and an input inside it would lose the keyboard.
  const header = (
    <View>
      <View style={styles.fullWidth}>
        <FilterBar
          filters={filters}
          onChange={setFilters}
          onOpenPanel={() => setIsPanelOpen(true)}
        />
        {mode === "events" ? (
          <EventTypeShortcuts
            selected={eventFilters.types}
            onToggle={(type) =>
              setEventFilters((current) => ({
                ...current,
                types: toggleItemInArray(current.types, type),
              }))
            }
          />
        ) : (
          <CategoryShortcuts
            selected={filters.categories}
            onToggle={(category) =>
              setFilters((current) => ({
                ...current,
                categories: toggleItemInArray(current.categories, category),
              }))
            }
          />
        )}
      </View>
      {searched === "" && mode === "activities" ? listHeader : null}
      <Text style={styles.sectionTitle} accessibilityRole="header">
        {mode === "events" ? t("discoverEvents") : t("discoverActivities")}
      </Text>
    </View>
  );

  return (
    <View style={styles.container}>
      <SegmentedControl
        options={[
          { value: "activities", label: t("activities") },
          { value: "events", label: t("events") },
        ]}
        selected={mode}
        onSelect={setMode}
        accessibilityLabel={t("catalogueType")}
      />
      <SearchBar
        ref={inputRef}
        value={text}
        onChangeText={setText}
        onSubmit={() => setSubmitted(text)}
        onClear={() => setText("")}
        placeholder={t("searchActivitiesTutorsOrProviders")}
        accessibilityLabel={t("searchActivities")}
      />
      {invalid ? <Text style={styles.invalid}>{invalid}</Text> : null}
      {searched === "" && !hasFilters ? (
        <CatalogList
          onOpen={onOpen}
          header={header}
          mode={mode}
          eventFilters={eventFilters}
        />
      ) : (
        <SearchResults
          mode={mode}
          eventFilters={eventFilters}
          query={searched}
          filters={filters}
          onOpen={onOpen}
          header={header}
        />
      )}
      {/* Mounted only while open, so it starts from the applied filters */}
      {isPanelOpen ? (
        <CatalogFilterPanel
          filters={filters}
          eventFilters={mode === "events" ? eventFilters : null}
          onApply={(applied, appliedEvents) => {
            setFilters(applied);
            if (appliedEvents) setEventFilters(appliedEvents);
            setIsPanelOpen(false);
          }}
          onClose={() => setIsPanelOpen(false)}
        />
      ) : null}
    </View>
  );
}

const createStyles = (colors: ThemeColors) =>
  StyleSheet.create({
    container: { flex: 1 },
    // The list has a side padding of 16; the filter rows draw their own, and
    // scroll sideways from edge to edge
    fullWidth: { marginHorizontal: -16 },
    sectionTitle: {
      color: colors.text,
      fontSize: 20,
      fontWeight: "800",
      marginTop: 4,
      marginBottom: 10,
    },
    invalid: {
      color: colors.danger,
      marginHorizontal: 16,
      marginTop: 6,
      marginBottom: 6,
    },
  });
