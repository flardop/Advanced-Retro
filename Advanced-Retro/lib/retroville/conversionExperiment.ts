export const NOX_CONVERSION_EXPERIMENT = 'nox-casting-20261202';

export const NOX_CONVERSION_EVENTS = [
  'retroville_viewer_landing_view',
  'retroville_video_started',
  'retroville_buyer_cta_click',
] as const;

export const NOX_CAMPAIGN_REFS = {
  web: 'agt1xc',
  instagram: '6nw18n',
  facebook: '8035ex',
  youtube: '7k7s45',
  tiktok: '1aytzv',
  x: '543w76',
  threads: '74ab5u',
} as const;

export const NOX_ENTRY_CONTENTS = ['a-actitud', 'b-ropa', 'perfil'] as const;
export type NoxCampaignSource = keyof typeof NOX_CAMPAIGN_REFS;
export type NoxEntryContent = (typeof NOX_ENTRY_CONTENTS)[number];

export function isNoxCampaignSource(value: unknown): value is NoxCampaignSource {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(NOX_CAMPAIGN_REFS, value);
}

export function isNoxEntryContent(value: unknown): value is NoxEntryContent {
  return typeof value === 'string' && NOX_ENTRY_CONTENTS.some((content) => content === value);
}

export function resolveNoxCampaignEntry(searchParams: Record<string, string | string[] | undefined>) {
  const source = isNoxCampaignSource(searchParams.utm_source) ? searchParams.utm_source : 'web';
  const contentId = isNoxEntryContent(searchParams.utm_content) ? searchParams.utm_content : undefined;
  const campaignUrl = new URL(
    'https://www.kickstarter.com/projects/1318310768/retroville-the-city-that-never-updated'
  );
  campaignUrl.searchParams.set('ref', NOX_CAMPAIGN_REFS[source]);
  campaignUrl.searchParams.set('utm_source', source);
  campaignUrl.searchParams.set('utm_medium', source === 'web' ? 'website' : 'social');
  campaignUrl.searchParams.set('utm_campaign', NOX_CONVERSION_EXPERIMENT);
  if (contentId) campaignUrl.searchParams.set('utm_content', contentId);
  const isTest = Array.isArray(searchParams.rv_test)
    ? searchParams.rv_test.includes('1')
    : searchParams.rv_test === '1';

  return { source, contentId, campaignUrl: campaignUrl.toString(), isTest };
}
