/**
 * @module ReasonDocs
 * @description Root layout component for the Reason Docs editor application.
 * Assembles the resizable sidebar, document tabs, editor area, right-panel outline,
 * and all application-level dialogs into a single responsive shell.
 */
import { EditorArea, type ReasonEditorEngine } from './EditorArea';
import { RightPanel } from './RightPanel';
import { useReasonDocsState } from './useReasonDocsState';
import { Button } from '../app-ui/button';
import { useTheme } from 'next-themes';
import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ComponentType, type ReactNode } from 'react';
import { SplitPane, Pane } from 'react-split-pane';
import { usePersistence } from 'react-split-pane/persistence';
import { ssrSafeLocalStorage } from '../utils/storage';
import { Menu, PanelRight } from 'lucide-react';
import type { OpenTabItem, SidebarProps, SidebarContentProps, Document } from 'react-reason-editor-sidebar';
import { useDocumentAccessRequest } from '../app-hooks/useDocumentAccessRequest';
import { DocumentAccessDialog } from '../dialogs/DocumentAccessDialog';
import type { FileSourceProvider } from './fileSourceProvider';
import '../app-styles/split-pane.css';

// Loaded on demand, like the editor in `EditorArea`: the dialogs (settings,
// teams, search, invite, tags) only matter once one of them is opened, and the
// floating outline only once an open document has headings. Neither belongs in
// the chunk that draws the shell.
const ReasonDocsDialogs = lazy(() =>
  import('./ReasonDocsDialogs').then((mod) => ({ default: mod.ReasonDocsDialogs })),
);
const DynamicIslandTOC = lazy(() =>
  import('../search/DynamicIslandTOC').then((mod) => ({ default: mod.DynamicIslandTOC })),
);

/** A non-document tab (e.g. a chat conversation) supplied by the host app. */
export interface ReasonDocsExtraTab {
  id: string;
  title: string;
  kind: 'chat';
}

interface ReasonDocsProps {
  /**
   * Renders the left files/folders sidebar (file tree, open tabs, outline,
   * AI/related panels, split-view menu). Supply `Sidebar` from
   * `react-reason-editor-sidebar`.
   */
  SidebarComponent: ComponentType<SidebarProps>;
  /**
   * Renders the body of the right panel — the same panel set as the
   * sidebar, stacked and configured independently. Supply `SidebarContent`
   * from `react-reason-editor-sidebar`.
   */
  SidebarContentComponent: ComponentType<SidebarContentProps>;
  mainContent?: ReactNode;
  /**
   * Optional content rendered below `mainContent` (e.g. a compact chat
   * input), stacked under the main area with minimal padding. On mobile
   * widths with room to spare it shares the bottom row with the app dock
   * instead of stacking above it.
   */
  belowMainContent?: ReactNode;
  /**
   * Optional content pinned above the left sidebar's footer icon row
   * (e.g. a chat input). Prefer this over `belowMainContent` when the
   * composer should live in the files sidebar rather than under the editor.
   */
  sidebarFooterContent?: ReactNode;
  /**
   * Changing this value (e.g. bumping a counter) opens the files sidebar.
   * Lets chrome mounted outside this component — like an app dock icon —
   * request the sidebar open.
   */
  openFilesSidebarSignal?: number | string;
  /**
   * Which editor to mount in the editing area. Defaults to `'plate'`, the
   * Plate stack in `PlateEditorWrapper`. Pass `'tiptap'` for the previous
   * engine — it still carries the features not yet ported to Plate, inline
   * comments among them.
   */
  editorEngine?: ReasonEditorEngine;
  /** Host-supplied non-document tabs (e.g. open chats) merged into the Open Tabs panel. */
  extraTabs?: ReasonDocsExtraTab[];
  /** ID of the currently active extra tab, if one is active instead of a document. */
  activeExtraTabId?: string;
  /** Called when an extra tab is selected from the Open Tabs panel. */
  onExtraTabSelect?: (id: string) => void;
  /** Called when an extra tab is closed from the Open Tabs panel. */
  onExtraTabClose?: (id: string) => void;
  /**
   * Called when several extra tabs are closed at once (e.g. "Close Other
   * Tabs"). Hosts that keep extra tabs in React state should implement this
   * and apply the whole batch in one update; without it the batch falls back
   * to repeated `onExtraTabClose` calls, which a host reading pre-close state
   * would collapse into a single close.
   */
  onExtraTabsClose?: (ids: string[]) => void;
  /** Called when the "new chat" action is triggered from the Open Tabs panel header. */
  onExtraTabAdd?: () => void;
  /** Called whenever a document/file tab becomes active, so the host can switch away from an extra tab. */
  onFileTabSelect?: () => void;
  /**
   * URL the sidebar's settings button opens. Defaults to `/settings` — the
   * button is a plain link to the settings page, not a dropdown menu.
   */
  settingsHref?: string;
  /**
   * Document ID to open as the active document once (e.g. restored from a
   * URL param on load). Applied only on the first render where the document
   * exists — later changes to this prop are ignored, so it never fights with
   * the user's own tab switching.
   */
  initialDocId?: string | null;
  /** Called whenever the active document changes, so the host can mirror it (e.g. into a URL param). */
  onActiveDocumentChange?: (docId: string | null) => void;
  /**
   * Generates short AI tips about the active document's content, given its
   * title and HTML content. Powers the sidebar "ai" panel's "Page tips"
   * section. Omitted when the host app has no tips-generation capability —
   * the section is hidden entirely in that case.
   */
  onGenerateTips?: (title: string, contentHtml: string) => Promise<string[]>;
  /**
   * Generates short suggested search queries ("topics") related to the
   * active document's content, given its title and HTML content. Powers
   * the sidebar "related" panel's "Search topics" section. Omitted when
   * the host app has no topics-generation capability to offer.
   */
  onGenerateTopics?: (title: string, contentHtml: string) => Promise<string[]>;
  /**
   * Runs a search for a generated topic (e.g. opens a new chat seeded with
   * it as the first message). Omitted when the host app has no search
   * capability to offer, hiding the "Search topics" section's click action.
   */
  onSearchTopic?: (topic: string) => void;
  /**
   * Called when the "Sign in" action is shown in the document-access
   * dialog (i.e. `initialDocId` points at someone else's document and the
   * viewer isn't authenticated). Omitted hides that action.
   */
  onSignIn?: () => void;
  /**
   * Lists external storage sources (e.g. synced Google Drive folders) for the
   * file tree. While the sidebar's active storage source is one this provider
   * can list, the tree shows that source's files instead of local notes, and
   * opening one shows it read-only: Google Docs in the editor, PDFs and images
   * in a viewer. Omitted, every non-local source is a no-op as before.
   */
  fileSourceProvider?: FileSourceProvider;
}

/**
 * Root application component that wires together all major UI regions.
 * Uses `useReasonDocsState` for shared state and `next-themes` for theme control.
 * Renders a resizable panel layout on desktop and a stacked layout on mobile.
 */
const Index = ({
  SidebarComponent,
  SidebarContentComponent,
  mainContent,
  belowMainContent,
  sidebarFooterContent,
  openFilesSidebarSignal,
  editorEngine,
  extraTabs,
  activeExtraTabId,
  onExtraTabSelect,
  onExtraTabClose,
  onExtraTabsClose,
  onExtraTabAdd,
  onFileTabSelect,
  initialDocId,
  onActiveDocumentChange,
  onGenerateTips,
  onGenerateTopics,
  onSearchTopic,
  onSignIn,
  settingsHref,
  fileSourceProvider,
}: ReasonDocsProps) => {
  const { theme, setTheme } = useTheme();
  const state = useReasonDocsState(openFilesSidebarSignal, fileSourceProvider);

  // The dialogs mount the first time any of them opens and then stay mounted,
  // so their close animations and their own state behave exactly as before.
  const anyDialogOpen =
    state.isSearchModalOpen ||
    state.isSettingsOpen ||
    state.isTeamsOpen ||
    state.isInviteModalOpen ||
    state.isTagDialogOpen;
  const [dialogsMounted, setDialogsMounted] = useState(false);
  useEffect(() => {
    if (anyDialogOpen) setDialogsMounted(true);
  }, [anyDialogOpen]);

  const [tips, setTips] = useState<string[]>([]);
  const [isTipsLoading, setIsTipsLoading] = useState(false);
  const [topics, setTopics] = useState<string[]>([]);
  const [isTopicsLoading, setIsTopicsLoading] = useState(false);

  // Restore the active document from a host-supplied ID (e.g. a `?docs=`
  // URL param) once, the first time it resolves to a real document.
  const initialDocIdAppliedRef = useRef(false);
  useEffect(() => {
    if (initialDocIdAppliedRef.current || !initialDocId) return;
    if (state.documents.some((doc) => doc.id === initialDocId)) {
      initialDocIdAppliedRef.current = true;
      if (initialDocId !== state.activeDocId) {
        state.handleSelectDocument(initialDocId);
      }
    }
  }, [initialDocId, state.documents, state.activeDocId, state.handleSelectDocument]);

  // When `initialDocId` isn't already in the locally-cached document list
  // (e.g. a shared `?docs=` link opened on a browser that never loaded this
  // doc before), fetch it from the server. If the caller can't access it,
  // this surfaces a "Request access" prompt instead of silently doing
  // nothing, as the effect above would.
  const { state: accessState, requestAccess, dismiss: dismissAccessDialog } = useDocumentAccessRequest(
    initialDocId ?? null,
    state.documents,
    (doc: Document) => {
      state.setDocuments((docs) => (docs.some((d) => d.id === doc.id) ? docs : [...docs, doc]));
    },
  );

  // Mirror the active document back to the host so it can sync a URL param.
  useEffect(() => {
    onActiveDocumentChange?.(state.activeDocId);
  }, [state.activeDocId, onActiveDocumentChange]);

  // Clear any previously generated page tips/topics when the active
  // document changes, so stale results from the last document are never shown.
  useEffect(() => {
    setTips([]);
    setTopics([]);
  }, [state.activeDocId]);

  const handleGenerateTips = async () => {
    if (!onGenerateTips || !state.activeDocument) return;
    setIsTipsLoading(true);
    try {
      const generated = await onGenerateTips(state.activeDocument.title, state.activeDocument.content || '');
      setTips(generated);
    } catch {
      setTips([]);
    } finally {
      setIsTipsLoading(false);
    }
  };

  const tipsProps = onGenerateTips
    ? { tips, isTipsLoading, onGenerateTips: handleGenerateTips }
    : undefined;

  const handleGenerateTopics = async () => {
    if (!onGenerateTopics || !state.activeDocument) return;
    setIsTopicsLoading(true);
    try {
      const generated = await onGenerateTopics(state.activeDocument.title, state.activeDocument.content || '');
      setTopics(generated);
    } catch {
      setTopics([]);
    } finally {
      setIsTopicsLoading(false);
    }
  };

  const topicsProps = onGenerateTopics
    ? { topics, isTopicsLoading, onGenerateTopics: handleGenerateTopics, onSearchTopic }
    : undefined;

  // Use persistence hook for sidebar sizes
  const [sidebarSizes, setSidebarSizes] = usePersistence({
    key: 'reason-docs-sidebar',
    storage: ssrSafeLocalStorage,
  });

  /** Toggles between 'dark' and 'light' application theme. */
  const handleToggleTheme = () => {
    setTheme(theme === 'dark' ? 'light' : 'dark');
  };

  // Merge document tabs with host-supplied extra tabs (e.g. open chats) into
  // a single ordered list for the "Open Tabs" panel.
  const tabItems: OpenTabItem[] = useMemo(() => {
    const fileItems: OpenTabItem[] = state.openTabs.map((id) => ({
      id,
      title: state.findDocument(id)?.title || 'Untitled',
      kind: 'file' as const,
    }));
    const chatItems: OpenTabItem[] = (extraTabs ?? []).map((t) => ({
      id: t.id,
      title: t.title,
      kind: t.kind,
    }));
    return [...fileItems, ...chatItems];
  }, [state.openTabs, state.allDocuments, extraTabs]);

  const activeTabId = activeExtraTabId ?? state.activeDocId;

  const handleTabChange = (id: string) => {
    if (extraTabs?.some((t) => t.id === id)) {
      onExtraTabSelect?.(id);
    } else {
      state.handleTabChange(id);
      onFileTabSelect?.();
    }
  };

  const handleTabClose = (id: string) => {
    if (extraTabs?.some((t) => t.id === id)) {
      onExtraTabClose?.(id);
    } else {
      state.handleTabClose(id);
    }
  };

  /**
   * Closes a batch of tabs (e.g. "Close Tabs Below"/"Close Other Tabs") in
   * one pass: document tabs go to a single `handleTabsClose` state update and
   * host-owned extra tabs go to `onExtraTabsClose`. Both sides read their tab
   * list from the current render, so closing one id at a time would apply
   * every close to the same stale list and drop all but the last.
   */
  const handleTabsClose = (ids: string[]) => {
    const extraIds = ids.filter((id) => extraTabs?.some((t) => t.id === id));
    const fileIds = ids.filter((id) => !extraIds.includes(id));

    if (fileIds.length > 0) state.handleTabsClose(fileIds);

    if (extraIds.length > 0) {
      if (onExtraTabsClose) {
        onExtraTabsClose(extraIds);
      } else {
        extraIds.forEach((id) => onExtraTabClose?.(id));
      }
    }
  };

  // Creating a note (not a folder) opens it as the active document, so
  // switch away from whatever extra tab (e.g. a chat) was showing.
  const handleAdd = (parentId: string | null, isFolder?: boolean) => {
    state.handleAddDocument(parentId, isFolder);
    if (!isFolder) onFileTabSelect?.();
  };

  // Selecting a document (e.g. from the file tree) should also switch away
  // from an active chat/extra tab, since it opens as the active document.
  const handleSelect = (id: string) => {
    state.handleSelectDocument(id);
    onFileTabSelect?.();
  };

  const sidebarProps = {
    // The active external source's files when one is selected, else local notes.
    documents: state.treeDocuments,
    activeId: state.activeDocId,
    activeDocument: state.activeDocument,
    onSelect: handleSelect,
    onAdd: handleAdd,
    onDelete: state.handleDeleteDocument,
    onDuplicate: state.handleDuplicateDocument,
    onCreateFile: state.handleCreateFile,
    onToggleExpand: state.handleToggleExpand,
    onSetExpandedFolders: state.handleSetExpandedFolders,
    onMove: state.handleMoveDocument,
    onManageTags: state.handleManageTags,
    onRename: (id: string, title: string) => state.handleUpdateDocument(id, { title }),
    searchQuery: state.searchQuery,
    onSearchChange: state.setSearchQuery,
    onSearchClear: () => state.setSearchQuery(''),
    onSearchFocus: () => state.setIsSearchModalOpen(true),
    isOpen: state.isSidebarOpen,
    onOpenChange: state.setIsSidebarOpen,
    isMobile: state.isMobile,
    leftPanels: state.leftPanels,
    onLeftPanelsChange: state.setLeftPanels,
    rightPanels: state.rightPanels,
    onRightPanelsChange: state.setRightPanels,
    settingsHref,
    onInviteClick: () => state.setIsInviteModalOpen(true),
    onRestore: state.handleRestoreDocument,
    onPermanentDelete: state.handlePermanentDelete,
    newDocumentId: state.newDocumentId,
    showDynamicIsland: state.showDynamicIsland,
    onToggleDynamicIsland: () => state.setShowDynamicIsland(!state.showDynamicIsland),
    activeFileSourceId: state.activeFileSourceId,
    onFileSourceChange: state.handleFileSourceChange,
    onNavigate: (key: string) => state.editorRef.current?.scrollToHeading(key),
    editorRef: state.editorRef,
    openTabs: state.openTabs,
    activeTab: activeTabId,
    onTabChange: handleTabChange,
    onTabClose: handleTabClose,
    onTabsClose: handleTabsClose,
    onTabRename: (id: string, title: string) => state.handleUpdateDocument(id, { title }),
    onSplitRight: state.handleSplitRight,
    onReopenLastClosed: state.handleReopenLastClosed,
    canReopenLastClosed: state.closedTabsHistory.length > 0,
    tabItems,
    onNewChat: onExtraTabAdd,
    aiProps: {
      isAiLoading: state.isAiLoading,
      aiSuggestion: state.aiSuggestion,
      onAiApprove: state.handleAIApprove,
      onAiReject: state.handleAIReject,
      onAiRegenerate: state.handleAIRegenerate,
    },
    tipsProps,
    topicsProps,
    footerContent: sidebarFooterContent,
  };

  const editorProps = {
    activeDocument: state.activeDocument,
    engine: editorEngine,
    documents: state.allDocuments,
    splitViewDocId: state.splitViewDocId,
    activeDocId: state.activeDocId,
    isMobile: state.isMobile,
    editorRef: state.editorRef,
    onUpdateDocument: state.handleUpdateDocument,
    onHeadingsChange: state.setHeadings,
    onCloseSplitView: () => state.setSplitViewDocId(null),
    aiSuggestion: state.aiSuggestion,
    isAiLoading: state.isAiLoading,
    onAiRewrite: state.handleAIRewrite,
    onAiApprove: state.handleAIApprove,
    onAiReject: state.handleAIReject,
    onAiRegenerate: state.handleAIRegenerate,
    onInviteClick: () => state.setIsInviteModalOpen(true),
    onShareClick: () => state.setIsInviteModalOpen(true),
    externalContentError: state.activeDocId ? state.externalContentErrors[state.activeDocId] : undefined,
    onRetryExternalContent: () => state.activeDocId && state.retryExternalContent(state.activeDocId),
  };


  const rightPanel = state.rightPanels.length > 0 && (
    <RightPanel
      panels={state.rightPanels}
      documents={state.treeDocuments}
      activeId={state.activeDocId}
      activeDocument={state.activeDocument}
      onSelect={handleSelect}
      onAdd={handleAdd}
      onDelete={state.handleDeleteDocument}
      onDuplicate={state.handleDuplicateDocument}
      onSetExpandedFolders={state.handleSetExpandedFolders}
      onMove={state.handleMoveDocument}
      onManageTags={state.handleManageTags}
      onRename={(id: string, title: string) => state.handleUpdateDocument(id, { title })}
      headings={state.headings}
      onNavigate={(key) => state.editorRef.current?.scrollToHeading(key)}
      editorRef={state.editorRef}
      openTabs={state.openTabs}
      activeTab={activeTabId}
      onTabChange={handleTabChange}
      onTabClose={handleTabClose}
      onTabsClose={handleTabsClose}
      onTabRename={(id: string, title: string) => state.handleUpdateDocument(id, { title })}
      onSplitRight={state.handleSplitRight}
      onReopenLastClosed={state.handleReopenLastClosed}
      canReopenLastClosed={state.closedTabsHistory.length > 0}
      tabItems={tabItems}
      onNewChat={onExtraTabAdd}
      aiProps={{
        isAiLoading: state.isAiLoading,
        aiSuggestion: state.aiSuggestion,
        onAiApprove: state.handleAIApprove,
        onAiReject: state.handleAIReject,
        onAiRegenerate: state.handleAIRegenerate,
      }}
      tipsProps={tipsProps}
      topicsProps={topicsProps}
      onClose={() => state.setRightPanels([])}
      isMobile={state.isMobile}
      isOpen={state.isRightSidebarOpen}
      onOpenChange={state.setIsRightSidebarOpen}
      SidebarContentComponent={SidebarContentComponent}
    />
  );

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      {state.isMobile ? (
        <div className="flex-1 flex flex-col overflow-hidden">
          {/* Hamburger bar: opens the left (files) and right sidebars as drawers. */}
          <div className="flex items-center justify-between h-10 px-1 border-b border-sidebar-border/60 shrink-0">
            <Button
              variant="ghost"
              size="sm"
              className="size-8 p-0"
              onClick={() => state.setIsSidebarOpen(true)}
              aria-label="Open sidebar"
            >
              <Menu className="h-5 w-5" />
            </Button>
            {state.rightPanels.length > 0 && (
              <Button
                variant="ghost"
                size="sm"
                className="size-8 p-0"
                onClick={() => state.setIsRightSidebarOpen(true)}
                aria-label="Open right panel"
              >
                <PanelRight className="h-5 w-5" />
              </Button>
            )}
          </div>
          <div className="flex-1 flex overflow-hidden">
            <SidebarComponent {...sidebarProps} headings={state.headings} />
            <main className="flex-1 overflow-hidden flex flex-col">
              <div className="flex-1 min-h-0 overflow-hidden flex flex-col">
                {mainContent ?? <EditorArea {...editorProps} />}
              </div>
              {belowMainContent && (
                <div className="shrink-0 px-2 pt-1 pb-[60px] sm:pb-2 sm:pr-56">
                  {belowMainContent}
                </div>
              )}
            </main>
            {rightPanel}
          </div>
        </div>
      ) : (
        <div className="flex-1 overflow-hidden">
          <SplitPane direction="horizontal" onResize={setSidebarSizes}>
            {/* Sidebar */}
            <Pane size={sidebarSizes?.[0] || '250px'} minSize="0px" maxSize="600px">
              <div className="overflow-y-auto overflow-x-hidden bg-background">
                <SidebarComponent {...sidebarProps} headings={state.headings} />
              </div>
            </Pane>

            {/* Main area */}
            <Pane>
              <div className="h-screen flex flex-col bg-background">
                <div className="flex-1 flex min-h-0">
                  <div className="flex-1 min-h-0 overflow-auto">
                    {mainContent ?? <EditorArea {...editorProps} />}
                  </div>
                  {rightPanel}
                </div>
                {belowMainContent && (
                  <div className="shrink-0 px-2 pb-2">{belowMainContent}</div>
                )}
              </div>
            </Pane>
          </SplitPane>
        </div>
      )}

      {state.headings.length > 0 && state.rightPanels.length === 0 && state.showDynamicIsland && (
        <Suspense fallback={null}>
          <DynamicIslandTOC
            headings={state.headings}
            onNavigate={(key) => state.editorRef.current?.scrollToHeading(key)}
            editorRef={state.editorRef}
          />
        </Suspense>
      )}

      {(dialogsMounted || anyDialogOpen) && (
        <Suspense fallback={null}>
          <ReasonDocsDialogs
            isSearchModalOpen={state.isSearchModalOpen}
            setIsSearchModalOpen={state.setIsSearchModalOpen}
            isSettingsOpen={state.isSettingsOpen}
            setIsSettingsOpen={state.setIsSettingsOpen}
            isTeamsOpen={state.isTeamsOpen}
            setIsTeamsOpen={state.setIsTeamsOpen}
            isInviteModalOpen={state.isInviteModalOpen}
            setIsInviteModalOpen={state.setIsInviteModalOpen}
            isTagDialogOpen={state.isTagDialogOpen}
            setIsTagDialogOpen={state.setIsTagDialogOpen}
            documents={state.documents}
            activeDocument={state.activeDocument}
            tagManagementDocId={state.tagManagementDocId}
            defaultSidebarView={state.defaultSidebarView}
            setDefaultSidebarView={state.setDefaultSidebarView}
            enableDatabaseSync={state.enableDatabaseSync}
            setEnableDatabaseSync={state.setEnableDatabaseSync}
            setDocuments={state.setDocuments}
            onSelectDocument={handleSelect}
            onToggleTheme={handleToggleTheme}
            currentTheme={theme}
            onUpdateTags={state.handleUpdateTags}
          />
        </Suspense>
      )}

      <DocumentAccessDialog
        state={accessState}
        onRequestAccess={requestAccess}
        onOpenChange={(open) => { if (!open) dismissAccessDialog(); }}
        onSignIn={onSignIn}
      />
    </div>
  );
};

export default Index;
