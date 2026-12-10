import { MarkEdit } from 'markedit-api';
import type { MenuItem } from 'markedit-api';
import { resetDictionary } from './lint';
import { proofread, ignoreAll, resetIgnoredProblems } from './proofread';
import { togglePanelEffect } from './panel';
import { setClickTooltip } from './tooltip';
import { repoUrl } from './const';

export function buildMenuItem(): MenuItem {
  return {
    title: 'Proofread',
    icon: 'text.badge.checkmark',
    children: [
      {
        title: 'Proofread Now',
        action: proofreadNow,
      },
      {
        title: 'Review Problems',
        action: reviewProblems,
      },
      { separator: true },
      {
        title: 'Ignore All',
        action: () => ignoreAll(MarkEdit.editorView),
      },
      {
        title: 'Reset Ignored Problems',
        action: () => resetIgnoredProblems(MarkEdit.editorView),
      },
      {
        title: 'Reset Dictionary',
        action: async () => {
          const result = await MarkEdit.showAlert({
            title: 'Are you sure you want to reset the dictionary?',
            message: 'All custom words you have added will be removed. This action cannot be undone.',
            buttons: ['Reset', 'Cancel'],
          });

          if (result === 0) {
            await resetDictionary();
            await proofreadNow();
          }
        },
      },
      { separator: true },
      {
        title: `Version ${__PKG_VERSION__}`,
        action: () => open(`${repoUrl}/releases/tag/v${__PKG_VERSION__}`),
      },
      {
        title: 'Check Releases (GitHub)',
        action: () => open(`${repoUrl}/releases`),
      },
    ],
  };
}

async function proofreadNow() {
  await proofread(MarkEdit.editorView);
}

async function reviewProblems() {
  await proofread(MarkEdit.editorView, [
    setClickTooltip.of(null),
    togglePanelEffect.of(true),
  ]);
}
