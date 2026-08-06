'use client';

import { Button, Tabs, TextArea, TextField } from '@heroui/react';
import { Widget } from '@heroui-pro/react';

type CommentTabProps = {
  adminComment: string;
  updateLoading: boolean;
  onAdminCommentChange: (value: string) => void;
  onSave: () => void;
};

export function CommentTab({
  adminComment,
  updateLoading,
  onAdminCommentChange,
  onSave,
}: CommentTabProps) {
  return (
    <Tabs.Panel
      id="comment"
      className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
    >
      <Widget className="w-full">
        <Widget.Header>
          <Widget.Title>Комментарий администратора</Widget.Title>
        </Widget.Header>
        <Widget.Content className="space-y-3">
          <TextField>
            <TextArea
              rows={6}
              value={adminComment}
              onChange={(event) => onAdminCommentChange(event.target.value)}
              placeholder="Комментарий администратора"
              aria-label="Комментарий администратора"
            />
          </TextField>
          <div className="flex justify-end">
            <Button
              variant="primary"
              size="sm"
              isPending={updateLoading}
              onPress={onSave}
            >
              Сохранить комментарий
            </Button>
          </div>
        </Widget.Content>
      </Widget>
    </Tabs.Panel>
  );
}
