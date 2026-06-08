'use client';

import type { DocumentUserBriefDto } from '@/types/features/documentsFlow';

import { DocumentOrganizationEmployees } from './DocumentOrganizationEmployees';
import { DocumentOrganizationTree } from './DocumentOrganizationTree';
import { DocumentSelectedUsersPanel } from './DocumentSelectedUsersPanel';
import type { OrgTreeItem } from './organizationTree';
import { useDocumentUserPicker } from './useDocumentUserPicker';

type DocumentUserPickerPanelProps = {
  users: DocumentUserBriefDto[];
  onChange: (users: DocumentUserBriefDto[]) => void;
  orgTreeItems: OrgTreeItem[];
  defaultOrgId: number | null;
  loadingOrgTree?: boolean;
  orgTreeError?: string | null;
  isActive: boolean;
  instruction?: string;
};

export function DocumentUserPickerPanel({
  users,
  onChange,
  orgTreeItems,
  defaultOrgId,
  loadingOrgTree = false,
  orgTreeError = null,
  isActive,
  instruction,
}: DocumentUserPickerPanelProps) {
  const picker = useDocumentUserPicker({
    users,
    onChange,
    defaultOrgId,
    isActive,
    orgTreeItems,
  });

  return (
    <div className="flex flex-col gap-4">
      {instruction ? <p className="text-muted text-sm">{instruction}</p> : null}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <DocumentOrganizationTree
          items={orgTreeItems}
          loadError={orgTreeError}
          loading={loadingOrgTree}
          selectedOrgKey={picker.selectedOrgKey}
          onSelectedOrgKeyChange={picker.setSelectedOrgKey}
        />
        <DocumentOrganizationEmployees
          activeOrgId={picker.activeOrgId}
          isSearchMode={picker.isSearchMode}
          loading={picker.loadingUsers || picker.loadingSearch}
          selectedKeys={picker.employeeSelectedKeys}
          userSearch={picker.userSearchDraft}
          users={picker.displayedUsers}
          onSelectionChange={picker.handleEmployeeSelectionChange}
          onUserSearchChange={picker.setUserSearchDraft}
        />
      </div>

      <DocumentSelectedUsersPanel users={picker.selectedList} onRemove={picker.removeUser} />
    </div>
  );
}
