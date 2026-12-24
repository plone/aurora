import type { Message } from '../../../provider/messages';
import type { BulkKind } from '../../bulk';
import { messages, type Counted } from '../../messages';

export const BULK_LABELS: Record<BulkKind, Message> = {
  addToGroup: messages.bulkAddToGroup,
  removeFromGroup: messages.bulkRemoveFromGroup,
  addRole: messages.bulkAddRole,
  removeRole: messages.bulkRemoveRole,
  resetPassword: messages.bulkResetPassword,
  deleteUsers: messages.bulkDeleteUsers,
  deleteGroups: messages.bulkDeleteGroups,
};

/** The question, its button, and what to say when it's done. */
export const BULK_TEXTS: Record<
  BulkKind,
  { title: Counted; confirm: Counted; done: Counted }
> = {
  addToGroup: {
    title: {
      one: messages.bulkTitleAddToGroupOne,
      other: messages.bulkTitleAddToGroup,
    },
    confirm: {
      one: messages.bulkConfirmAddToGroupOne,
      other: messages.bulkConfirmAddToGroup,
    },
    done: {
      one: messages.bulkDoneAddToGroupOne,
      other: messages.bulkDoneAddToGroup,
    },
  },
  removeFromGroup: {
    title: {
      one: messages.bulkTitleRemoveFromGroupOne,
      other: messages.bulkTitleRemoveFromGroup,
    },
    confirm: {
      one: messages.bulkConfirmRemoveFromGroupOne,
      other: messages.bulkConfirmRemoveFromGroup,
    },
    done: {
      one: messages.bulkDoneRemoveFromGroupOne,
      other: messages.bulkDoneRemoveFromGroup,
    },
  },
  addRole: {
    title: {
      one: messages.bulkTitleAddRoleOne,
      other: messages.bulkTitleAddRole,
    },
    confirm: {
      one: messages.bulkConfirmAddRoleOne,
      other: messages.bulkConfirmAddRole,
    },
    done: {
      one: messages.bulkDoneAddRoleOne,
      other: messages.bulkDoneAddRole,
    },
  },
  removeRole: {
    title: {
      one: messages.bulkTitleRemoveRoleOne,
      other: messages.bulkTitleRemoveRole,
    },
    confirm: {
      one: messages.bulkConfirmRemoveRoleOne,
      other: messages.bulkConfirmRemoveRole,
    },
    done: {
      one: messages.bulkDoneRemoveRoleOne,
      other: messages.bulkDoneRemoveRole,
    },
  },
  resetPassword: {
    title: {
      one: messages.bulkTitleResetPasswordOne,
      other: messages.bulkTitleResetPassword,
    },
    confirm: {
      one: messages.bulkConfirmResetPasswordOne,
      other: messages.bulkConfirmResetPassword,
    },
    done: {
      one: messages.bulkDoneResetPasswordOne,
      other: messages.bulkDoneResetPassword,
    },
  },
  deleteUsers: {
    title: {
      one: messages.bulkTitleDeleteUsersOne,
      other: messages.bulkTitleDeleteUsers,
    },
    confirm: {
      one: messages.bulkConfirmDeleteUsersOne,
      other: messages.bulkConfirmDeleteUsers,
    },
    done: {
      one: messages.bulkDoneDeleteUsersOne,
      other: messages.bulkDoneDeleteUsers,
    },
  },
  deleteGroups: {
    title: {
      one: messages.bulkTitleDeleteGroupsOne,
      other: messages.bulkTitleDeleteGroups,
    },
    confirm: {
      one: messages.bulkConfirmDeleteGroupsOne,
      other: messages.bulkConfirmDeleteGroups,
    },
    done: {
      one: messages.bulkDoneDeleteGroupsOne,
      other: messages.bulkDoneDeleteGroups,
    },
  },
};
