export type DocumentsFlowGridColumn<T extends object> = import('@heroui-pro/react').DataGridColumn<T> & {
  visibility?: {
    sm?: boolean;
    md?: boolean;
    lg?: boolean;
    xl?: boolean;
  };
};
