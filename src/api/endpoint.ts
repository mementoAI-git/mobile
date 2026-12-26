export default {
  // auth
  login: '/auth/login',
  register: '/auth/register',
  sendLink: '/auth/send-link',
  resendVerificationLink: '/auth/send-link',
  verifyEmail: '/auth/verify-email',
  refreshToken: '/auth/refresh-token',
  logout: '/auth/logout',
  logoutOther: '/auth/logout/other',
  oauth: '/auth/oauth/',
  setPassword: '/auth/set-password',
  verify2FALogin: '/auth/2fa/verify',
  passkeyRegisterBegin: '/auth/passkey/register/begin',
  passkeyRegisterComplete: '/auth/passkey/register/complete',
  passkeyLoginBegin: '/auth/passkey/login/begin',
  passkeyLoginComplete: '/auth/passkey/login/complete',

  // user
  profile: '/users/profile',
  listPasskeys: '/users/passkeys',
  deletePasskey: '/users/passkeys/:credential_id',
  userContext: '/users/context',
  persona: '/users/persona',
  personaMemoryInsightsSummary: '/users/persona/memory-insights-summary',
  personaObservations: '/persona/observations',
  personaObservation: '/persona/observations/:observationId',
  /** Current rotating batch of insights */
  insights: '/users/insights',
  /** Memories behind an insight (?insight=) or enrichment field (?category=) */
  insightSources: '/users/insights/sources',
  completeOnboarding: '/users/complete-onboarding',
  uploadPicture: '/users/upload-picture',
  changePassword: '/users/change-password',
  setup2FA: '/users/2fa/setup',
  verifyTOTP: '/users/2fa/verify',
  disable2FA: '/users/2fa/disable',
  deleteAccount: '/users/account',
  userStats: '/users/stats',

  // beneficiaries
  beneficiaries: '/beneficiaries',
  beneficiary: '/beneficiaries/:id',
  resendInvite: '/beneficiaries/invite/resend',
  getInvite: '/beneficiaries/invite/',
  acceptInvite: '/beneficiaries/invite/accept',

  // groups
  groups: '/groups',
  group: '/groups/:id',
  groupsSearch: '/groups/search',
  groupMembers: '/groups/:id/members',
  groupMember: '/groups/:id/members/:beneficiaryId',

  // files
  upload: '/files/upload',
  files: '/files',

  // push devices
  pushDevices: '/push-devices',

  // prompts
  prompts: '/prompts',
  suggestions: '/prompts/suggestions',
  replyPrompt: '/prompts/reply',
  promptDetails: '/prompts/',
  promptCategories: '/prompts/categories/',
  exploreCategories: '/prompts/categories',
  overviewPrompt: '/prompts/suggestions/overview',

  // memories
  memories: '/memories',
  memorySearch: '/memories/search',
  memory: '/memories/:id',
  conversationAttachments: '/memories/:id/attachments',
  bookmarkMemory: '/memories/:id/bookmark',
  conversations: '/memories/conversations',
  stories: '/memories/stories',
  memoryPrompt: '/memories/prompt',
  restoreMemory: '/memories/:id/restore',
  memoriesStats: '/memories/stats',
  addMessageToMemory: '/memories/add-message',
  conversationEnrichment: '/memories/:id/enrichment',

  memoriesQuickCapture: '/memories/quick-capture',

  // ai
  aiPrompt: '/ai/prompt',
  aiGreet: '/ai/prompt/greet',
  aiPromptMessage: '/ai/prompt/messages',
  messageReaction: '/ai/prompt/messages/:id/reaction',
  messageAttachment: '/ai/prompt/messages/:id/attachments/:fileId',
  conversationAttachment: '/ai/conversation/:id/attachments/:fileId',
  userDigitalMind: '/users/digital-mind',
  userAiConsent: '/users/ai-consent',
  transcription: '/ai/transcribe-audio',
  startConversation: '/ai/conversation/new',
  renameConversation: '/ai/conversation/:id/rename',
  deleteConversation: '/ai/conversation/:id',
  spokenReply: '/ai/spoken-reply',
  ephemeralToken: '/ai/ephemeral-token',
  voiceTurns: '/ai/voice/turns',
  voiceMemorySearch: '/ai/voice/memory-search',
  voiceTool: (name: string) => `/ai/voice/tools/${encodeURIComponent(name)}`,
  chatAction: (name: string) => `/ai/chat/actions/${encodeURIComponent(name)}`,
  chatUndo: '/ai/chat/undo',
  voiceCallEnd: '/ai/voice/calls/:sessionId/end',
  voiceCallSummary: '/ai/voice/calls/:sessionId/summary',
  voiceOpenAiSessions: '/ai/voice/openai/sessions',
  voiceCall: (sessionId: string) => `/ai/voice/calls/${encodeURIComponent(sessionId)}`,
  generateTags: '/ai/generate-tags',

  // capsule
  capsule: '/capsule',
  capsuleById: '/capsule/:id',
  capsuleDelete: '/capsule/:id',
  capsuleStats: '/capsule/stats',

  // activities
  activities: '/activities',

  // feedback
  feedback: '/feedback',

  // onboarding (Groot)
  onboardingDetails: '/users/onboarding-details',
  onboarding: '/users/onboarding',
  onboardingSkip: '/users/onboarding/skip',
  hostOnboardingChatPrompt: '/users/onboarding/chat/prompt',

  // billing
  billingSubscription: '/billing/subscription',
  billingCheckout: '/billing/checkout',
  billingUsage: '/billing/usage',
  billingPortal: '/billing/portal',
  billingPromoRedeem: '/billing/promo/redeem',
  billingInvoices: '/billing/invoices',
  billingCancel: '/billing/cancel',
  billingResume: '/billing/resume',
  billingIapVerify: '/billing/iap/verify',

  // exports
  archiveExport: '/exports/archive',
  archiveExportById: '/exports/archive/:id',
  archiveExportDownload: '/exports/archive/:id/download',
};
