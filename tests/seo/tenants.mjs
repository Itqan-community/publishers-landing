// Expected values are hard-coded on purpose: the test must not agree with a wrong config.
export const TENANTS = [
  {
    id: 'saudi-center',
    host: 'qhc.itqan.dev',
    name: 'المركز السعودي للتلاوات القرآنية والأحاديث النبوية',
    titleIncludes: 'المركز السعودي للتلاوات القرآنية',
    nameMarkers: ['المركز السعودي للتلاوات القرآنية', 'Saudi Center'],
    hosts: ['qhc.itqan.dev', 'saudi-recitation-center.netlify.app', 'saudi-recitations-center.com'],
    pageKinds: ['home', 'recitations', 'recitation'],
    wwwHasDns: false,
  },
  {
    id: 'tahbeer',
    host: 'tahbeer.net',
    name: 'تحبير',
    titleIncludes: 'تحبير',
    nameMarkers: ['تحبير', 'Tahbeer'],
    hosts: ['tahbeer.net', 'tahbeer.itqan.dev', 'project-tahbeer.netlify.app'],
    pageKinds: ['home', 'qiraah', 'recitation'],
    wwwHasDns: true,
  },
  {
    id: 'qiraat',
    host: 'quranqiraat.com',
    name: 'قراءات القرآن',
    titleIncludes: 'قراءات القرآن',
    nameMarkers: ['قراءات القرآن', 'Quranqiraat'],
    hosts: ['quranqiraat.com', 'qiraat-quran.netlify.app'],
    pageKinds: ['home', 'qiraah', 'recitation'],
    wwwHasDns: true,
  },
];

export const originOf = (tenant) => `https://${tenant.host}`;

export const USER_AGENTS = {
  Googlebot: 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  'Googlebot smartphone':
    'Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)',
  bingbot: 'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
  GPTBot:
    'Mozilla/5.0 AppleWebKit/537.36 (KHTML, like Gecko; compatible; GPTBot/1.2; +https://openai.com/gptbot)',
  'desktop Chrome':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
};
