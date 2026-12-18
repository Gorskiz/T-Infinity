import * as Schema from "effect/Schema";
import { ProjectId, ThreadId } from "./baseSchemas.ts";

import { KeybindingsConfig } from "./keybindings.ts";
import { EnvironmentTheme } from "./server.ts";
import * as Struct from "effect/Struct";
import { ClientSettingsSchema, ServerSettingsPatch } from "./settings.ts";

export const T3Appearance = Schema.Struct({
  diffColorScheme: ClientSettingsSchema.fields.diffColorScheme,
  chatWidth: ClientSettingsSchema.fields.chatWidth,
  effortDisplay: ClientSettingsSchema.fields.effortDisplay,
  appearanceContrast: ClientSettingsSchema.fields.appearanceContrast,
  panelAnimationDurationMs: ClientSettingsSchema.fields.panelAnimationDurationMs,
  fontSizeInterface: ClientSettingsSchema.fields.fontSizeInterface,
  fontSizePrompt: ClientSettingsSchema.fields.fontSizePrompt,
  fontSizeCode: ClientSettingsSchema.fields.fontSizeCode,
  fontSizeTerminal: ClientSettingsSchema.fields.fontSizeTerminal,
  fontFamilyCode: ClientSettingsSchema.fields.fontFamilyCode,
  fontFamilyComposer: ClientSettingsSchema.fields.fontFamilyComposer,
  fontFamilySans: ClientSettingsSchema.fields.fontFamilySans,
  fontFamilyTerminal: ClientSettingsSchema.fields.fontFamilyTerminal,
  fontSmoothing: ClientSettingsSchema.fields.fontSmoothing,
});

export const T3Preferences = ClientSettingsSchema.mapFields(
  Struct.pick([
    "notificationMode",
    "inAppNotificationsEnabled",
    "htmlPreviewWidth",
    "usageLimitsShowUsed",
    "loadBalancingEnabled",
    "loadBalancingWeights",
    "browserDefaultViewport",
    "browserDefaultZoomFactor",
    "browserDefaultAppearance",
    "browserRecordingFrameRate",
    "browserRecordingShowKeyPresses",
    "browserRecordingShowMousePresses",
    "browserLinkTarget",
    "browserSearchEngine",
    "browserAutoShowFloatingPreview",
    "confirmQuit",
    "confirmThreadArchive",
    "confirmTerminalClose",
    "confirmThreadDelete",
    "confirmThreadUnpin",
    "diffFilesCollapsed",
    "diffIgnoreWhitespace",
    "diffLayout",
    "environmentIdentificationMode",
    "glassOpacity",
    "persistComposerContextStrip",
    "pullRequestLinksOpenInApp",
    "composerRichTextEnabled",
    "sendShortcut",
    "followUpBehavior",
    "sideThreadOpenTarget",
    "proactivePanelsEnabled",
    "showSkillsInSlashMenu",
    "boringSidebarEnabled",
    "boringSidebarMultilineRows",
    "threadPopoutWindowsEnabled",
    "toolCallVisibility",
    "openThreadsAtLastUserMessage",
    "screenReaderAnnouncements",
    "screenReaderWindowTitle",
    "threadDetailsUsageEnabled",
    "threadDetailsItems",
    "threadDetailsOrder",
    "sidebarRowLayout",
    "sidebarWorkingShelfEnabled",
    "sidebarThreadGroupTint",
    "sidebarProjectGroupingMode",
    "sidebarProjectSortOrder",
    "sidebarThreadSortOrder",
    "timestampFormat",
    "voiceShortcutMode",
    "speechLanguage",
    "speechTranslateToEnglish",
    "speechSilenceFiltering",
    "speechStreaming",
    "speechRemoveFillerWords",
    "language",
    "wordWrap",
    "mathRenderingEnabled",
  ]),
);
export const T3ModelPreferences = ServerSettingsPatch.mapFields(
  Struct.pick([
    "favorites",
    "providerModelPreferences",
    "defaultModelSelection",
    "fallbackModelSelection",
    "responseStreamingMode",
    "threadGroupsEnabled",
    "promptSuggestionsEnabled",
    "snoozePresets",
    "sidebarAutoSettleKeepPullRequests",
    "sidebarAutoSettleOnMerge",
  ]),
);
const SourceProject = Schema.Struct({
  id: ProjectId,
  title: Schema.String,
  workspaceRoot: Schema.String,
});
const SourceThread = Schema.Struct({
  id: ThreadId,
  projectId: ProjectId,
  title: Schema.String,
  updatedAt: Schema.String,
  archived: Schema.Boolean,
});
export const T3ImportInput = Schema.Union([
  Schema.Struct({ action: Schema.Literal("preview") }),
  Schema.Struct({
    action: Schema.Literal("import"),
    project: SourceProject,
    threadId: Schema.NullOr(ThreadId),
  }),
]);
export type T3ImportInput = typeof T3ImportInput.Type;
export const T3ImportResult = Schema.Union([
  Schema.Struct({
    action: Schema.Literal("preview"),
    appearance: Schema.NullOr(T3Appearance),
    preferences: Schema.NullOr(T3Preferences),
    models: Schema.NullOr(T3ModelPreferences),
    keybindings: KeybindingsConfig,
    themes: Schema.Array(EnvironmentTheme),
    projects: Schema.Array(SourceProject),
    threads: Schema.Array(SourceThread),
  }),
  Schema.Struct({
    action: Schema.Literal("import"),
    projectId: ProjectId,
    threadId: Schema.NullOr(ThreadId),
    created: Schema.Boolean,
  }),
]);
export type T3ImportResult = typeof T3ImportResult.Type;
export class T3ImportError extends Schema.TaggedError<T3ImportError>()("T3ImportError", {
  message: Schema.String,
}) {}
