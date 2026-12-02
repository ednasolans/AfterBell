# Category names

Issue #166 stores Catalan, Spanish and English category labels in `categories.label_ca`, `label_es` and `label_en`. The migration fills in the original eleven categories. Each new category needs three nonblank labels. The stable `name` slug still identifies the category in records, filters and requests.

The app fetches the three labels in one authenticated catalogue query. Category cards and controls use the active interface language, and selectors sorted by label reorder when the language changes. The app has bundled labels for the original categories while the catalogue is unavailable.

To verify manually, switch among the three languages, then open the category filters, an activity card and a profile or activity form. Verify that the labels change and selections still refer to the same categories. Run `supabase/tests/category_labels.sql` against a local database with the migration applied to check the read permissions and label constraints.
