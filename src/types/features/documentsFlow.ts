export type SelectedDocumentType = {
  categoryId: string;
  itemId: string;
};

export type DocumentTypeItem = {
  id: string;
  label: string;
  description?: string;
};

export type DocumentCategory = {
  id: string;
  title: string;
  color: string;
  items: DocumentTypeItem[];
};

export type DocumentCreateDraft = {
  selectedType: SelectedDocumentType | null;
};

export type DocumentsFlowInDocumentsState = {
  loading: boolean;
  error: string | null;
  list: null;
};

export type DocumentsFlowState = {
  inDocuments: DocumentsFlowInDocumentsState;
};
