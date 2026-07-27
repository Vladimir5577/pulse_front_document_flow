export interface PurchaseCategoryItem {
  id: number;
  name: string;
}

export interface PurchaseCategory {
  id: number;
  name: string;
  /** Ответственный: при подаче заявки с этой категорией автоматически приглашается согласантом. */
  responsible: { id: number; name: string } | null;
  items: PurchaseCategoryItem[];
}

export interface PurchaseCategoriesState {
  items: PurchaseCategory[];
  loading: boolean;
  loaded: boolean;
  error: string | null;
}
