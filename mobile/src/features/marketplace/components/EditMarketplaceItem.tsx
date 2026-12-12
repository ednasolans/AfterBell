import { useTranslation } from "react-i18next";

import { ErrorView } from "@/components/ErrorView";
import { LoadingView } from "@/components/LoadingView";

import { toMarketplaceItemForm } from "../api/toMarketplaceItem";
import { useMarketplaceItem } from "../hooks/useMarketplaceItem";
import { useUpdateMarketplaceItem } from "../hooks/useUpdateMarketplaceItem";
import { MarketplaceItemForm } from "./MarketplaceItemForm";

type EditMarketplaceItemProps = { id: string; onSaved?: () => void };

export function EditMarketplaceItem({
  id,
  onSaved,
}: Readonly<EditMarketplaceItemProps>) {
  const { t } = useTranslation();
  const item = useMarketplaceItem(id);
  const updateItem = useUpdateMarketplaceItem();

  if (item.isPending) {
    return <LoadingView />;
  }

  if (item.isError) {
    return (
      <ErrorView
        message={t("itemCouldNotBeLoaded")}
        onRetry={() => item.refetch()}
      />
    );
  }

  return (
    <MarketplaceItemForm
      initialForm={toMarketplaceItemForm(item.data)}
      submitLabel={t("saveChanges")}
      onSubmit={(form) =>
        updateItem.mutateAsync({ id, form, previousPhotos: item.data.photos })
      }
      isSaving={updateItem.isPending}
      saveError={updateItem.error}
      onSaved={onSaved}
    />
  );
}
