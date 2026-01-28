// Copyright (C) 2024 The Android Open Source Project
//
// Licensed under the Apache License, Version 2.0 (the "License");
// you may not use this file except in compliance with the License.
// You may obtain a copy of the License at
//
//      http://www.apache.org/licenses/LICENSE-2.0
//
// Unless required by applicable law or agreed to in writing, software
// distributed under the License is distributed on an "AS IS" BASIS,
// WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
// See the License for the specific language governing permissions and
// limitations under the License.

import m from 'mithril';
import {AppImpl} from '../core/app_impl';
import {showModal, redrawModal} from '../widgets/modal';
import {Button} from '../widgets/button';
import {Spinner} from '../widgets/spinner';
import {HttpRpcEngine} from '../trace_processor/http_rpc_engine';

interface TraceFile {
  name: string;
  path: string;
  fullPath: string;
  size: number;
  modified: Date;
  type: string;
}

interface ServerTraceDialogAttrs {
  onFileSelected: (file: TraceFile) => void;
}

export class ServerTraceDialog
  implements m.ClassComponent<ServerTraceDialogAttrs>
{
  private files: TraceFile[] = [];
  private isLoading = false;
  private error: string | null = null;
  private selectedFile: TraceFile | null = null;
  private apiUrl = 'http://127.0.0.1:9002';

  oncreate() {
    this.fetchFileList();
  }

  fetchFileList() {
    this.isLoading = true;
    this.error = null;

    console.log('[ServerTraceDialog] Fetching file list from HTTP API...');

    fetch(`${this.apiUrl}/api/files`)
      .then((response: Response) => {
        console.log(
          `[ServerTraceDialog] HTTP response status: ${response.status}`,
        );
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json() as Promise<{files: TraceFile[]}>;
      })
      .then((data: {files: TraceFile[]}) => {
        console.log(
          `[ServerTraceDialog] Received ${data.files.length} files from API`,
        );
        this.files = (data.files ?? []).map((f) => ({
          ...f,
          modified: new Date(f.modified),
        }));
        this.isLoading = false;
        this.error = null;
        redrawModal();
      })
      .catch((error: Error) => {
        console.error('[ServerTraceDialog] Error fetching files:', error);
        this.error = `Failed to fetch files: ${error.message}`;
        this.isLoading = false;
        redrawModal();
      });
  }

  openSelectedFile() {
    if (!this.selectedFile) {
      return;
    }

    console.log('[ServerTraceDialog] Opening file:', this.selectedFile.path);
    this.isLoading = true;

    // Call HTTP API to open the file
    fetch(`${this.apiUrl}/api/open`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        filePath: this.selectedFile.path,
        clientId: `client-${Date.now()}`,
      }),
    })
      .then((response: Response) => {
        console.log(
          `[ServerTraceDialog] Open file HTTP response status: ${response.status}`,
        );
        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return response.json() as Promise<{success: boolean}>;
      })
      .then((data: {success: boolean}) => {
        console.log('[ServerTraceDialog] File opened successfully:', data);
        this.isLoading = false;

        // Close the dialog
        showModal({
          title: '',
          content: null,
          buttons: [],
        });

        // Use the existing HTTP RPC flow to connect to trace_processor
        HttpRpcEngine.rpcPort = '9001'; // Trace processor default port
        AppImpl.instance
          .openTraceFromHttpRpc()
          .then(() => {
            console.log(
              '[ServerTraceDialog] Successfully connected to trace processor',
            );
          })
          .catch((error: Error) => {
            console.error(
              '[ServerTraceDialog] Failed to connect to trace processor:',
              error,
            );
          });
      })
      .catch((error: Error) => {
        console.error('[ServerTraceDialog] Error opening file:', error);
        this.error = `Failed to open file: ${error.message}`;
        this.isLoading = false;
        redrawModal();
      });
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return Math.round((bytes / Math.pow(k, i)) * 100) / 100 + ' ' + sizes[i];
  }

  private formatDate(date: Date | string): string {
    const d = typeof date === 'string' ? new Date(date) : date;
    return d.toLocaleString();
  }

  view() {
    return m('div.server-trace-dialog', [
      // Title
      m('h2', 'Open Trace from Server'),

      // Loading indicator
      this.isLoading ? m(Spinner) : null,

      // Error message
      this.error
        ? m('div.error-message', [
            m(
              'span',
              {style: {color: '#d32f2f', fontWeight: 'bold'}},
              '⚠ Error: ',
            ),
            m('span', this.error),
          ])
        : null,

      // File list
      !this.isLoading
        ? m('div.file-list-container', [
            m('table.file-list', [
              m('thead', [
                m('tr', [
                  m('th', 'File Name'),
                  m('th', 'Size'),
                  m('th', 'Modified'),
                ]),
              ]),
              m(
                'tbody',
                this.files.map((file) =>
                  m(
                    'tr',
                    {
                      key: file.path,
                      class:
                        this.selectedFile?.path === file.path ? 'selected' : '',
                      onclick: () => {
                        this.selectedFile = file;
                        redrawModal();
                      },
                    },
                    [
                      m('td', m('span', {title: file.fullPath}, file.name)),
                      m('td', this.formatFileSize(file.size)),
                      m('td', this.formatDate(file.modified)),
                    ],
                  ),
                ),
              ),
            ]),
          ])
        : null,

      // Buttons
      m('div.dialog-buttons', [
        m(Button, {
          label: 'Open',
          disabled: !this.selectedFile || this.isLoading,
          onclick: () => this.openSelectedFile(),
        }),
        m(Button, {
          label: 'Refresh',
          disabled: this.isLoading,
          onclick: () => this.fetchFileList(),
        }),
        m(Button, {
          label: 'Cancel',
          onclick: () => {
            showModal({
              title: '',
              content: null,
              buttons: [],
            });
          },
        }),
      ]),
    ]);
  }
}

export function showServerTraceDialog(): void {
  showModal({
    title: 'Open Trace from Server',
    content: m(ServerTraceDialog),
    buttons: [],
  });
}
