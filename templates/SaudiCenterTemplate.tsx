/**
 * Saudi Center Template
 * 
 * Home page template for the Saudi Center for Quranic Recitations
 * Includes all sections from the Figma design
 */

import { TenantConfig } from '@/types/tenant.types';
import { PageLayout } from '@/components/layout/PageLayout';
import { HeroSection } from '@/components/sections/HeroSection';
import { PartnersSection } from '@/components/sections/PartnersSection';
import { AboutSection } from '@/components/sections/AboutSection';
import { StatisticsSection } from '@/components/sections/StatisticsSection';
import { RecitersSection } from '@/components/sections/RecitersSection';
import { FeaturedRecitationsSection } from '@/components/sections/FeaturedRecitationsSection';
import { RecordedMushafsSection } from '@/components/sections/RecordedMushafsSection';
import { SponsorsSection } from '@/components/sections/SponsorsSection';
import { ReciterCardProps } from '@/components/cards/ReciterCard';
import { RecitationItem } from '@/components/audio/AudioPlayer';
import { SponsorItem } from '@/components/sections/SponsorsSection';
import { HOME_CACHE_SECONDS } from '@/lib/api-cache';
import { getDeployEnv, getBackendUrl } from '@/lib/backend-url';
import { getRecordedMushafs } from '@/lib/recorded-mushafs';
import { getReciters, getReciterImageMapFromMushafs, enrichRecitersWithImageMap } from '@/lib/reciters';
import { getFeaturedRecitationTracks } from '@/lib/recitation-tracks';

interface SaudiCenterTemplateProps {
  tenant: TenantConfig;
  /** Base path for links: '' on custom domain, '/<tenantId>' on path-based */
  basePath?: string;
}

export async function SaudiCenterTemplate({ tenant, basePath = '' }: SaudiCenterTemplateProps) {
  const prefix = basePath || '';

  // Always use SSR - X-Tenant authentication is now in place
  const [rawReciters, mushafs] = await Promise.all([
    getReciters(tenant.id, prefix),
    getRecordedMushafs(tenant.id, {}, prefix, 'SaudiCenterTemplate (home)', {
      cacheSeconds: HOME_CACHE_SECONDS,
    }),
  ]);

  const [recitations, reciterImageMap] = await Promise.all([
    mushafs[0] ? getFeaturedRecitationTracks(tenant.id, 5, mushafs[0]) : Promise.resolve([]),
    getReciterImageMapFromMushafs(tenant.id, mushafs),
  ]);

  // /reciters/ API doesn't return images; enrich from tracks for ALL mushafs (production has multiple reciters)
  const reciters = enrichRecitersWithImageMap(rawReciters, reciterImageMap);

  const sponsors: SponsorItem[] = [
    {
      id: '1',
      name: 'أوقاف الراجحي',
      description: 'تأسس وقف الراجحي على يد الشيخ صالح الراجحي، وهو ملتزم بتمكين المجتمعات وتخفيف حدة الفقر. نحقق ذلك من خلال مشاريع التنمية المستدامة والمساعدات الإنسانية الشاملة.',
      logo: '/images/sponsor-rajhi.png',
      website: 'https://example.com',
    },
    {
      id: '2',
      name: 'أوقاف السبيعي',
      description: 'مؤسسة عبدالله بن إبراهيم السبيعي الخيرية مؤسسة مانحة تسعى لتمكين العمل الخيري في المملكة العربية السعودية، وتقديم الخدمات والمنتجات النوعية للمستفدين منه، بما يساهم في تحقيق رؤية 2030، عبر نوعين من الدعم ( التأثير ) و ( التمكين )',
      logo: '/images/sponsor-subai.png',
      website: 'https://example.com',
    },
  ];

  const aboutFeatures = [
    {
      id: '1',
      title: 'نخبة من القراء',
      description: 'أفضل التلاوات وأعذب الأصوات لنخبة القراء',
      iconSrc: '/icons/feature-muslim-gold.svg',
    },
    {
      id: '2',
      title: 'جودة عالية',
      description: 'تسجيلات بجودة صوتية استثنائية لأفضل تجربة استماع',
      iconSrc: '/icons/feature-award-gold.svg',
    },
    {
      id: '3',
      title: 'بث مباشر',
      description: 'استمع للتلاوات مباشرة على مدار الساعة',
      iconSrc: '/icons/feature-airdrop-gold.svg',
    },
    {
      id: '4',
      title: 'محتوى موثوق',
      description: 'تلاوات متنوعة بمختلف الأساليب الأدائية',
      iconSrc: '/icons/feature-ramadhan-gold.svg',
    },
  ];

  return (
    <PageLayout tenant={tenant}>
      {/* Hero has a shared background that also shows behind the (desktop) transparent header */}
      {/* Hero Section */}
      <div className="relative bg-bg-neutral-50 -mt-16 lg:-mt-header pt-7xl lg:pt-header">
        {/* Background image layer with diagonal fade (top-start -> bottom-end) */}
        <div className="hero-bg-pattern" aria-hidden="true" />

        {/* Hero Section */}
        <HeroSection
          content={tenant.content.hero}
          basePath={basePath}
          statsCard={{
            value: '2.5M',
            label: 'استماع على جميع المنصات',
            description: 'مستمعون من مختلف أنحاء العالم',
          }}
        />
      </div>

      {/* Partners Section moved to bottom */}
      {/* <PartnersSection /> */}

      {/* About Section — scroll target #about */}
      <AboutSection
        id="about"
        title="عن المركز"
        description="مـركـز حـكومـي تـــابـع لهـيئة الإذاعـة والـتلفزيـون، مــتخصص بإنتاج الــمحتوى الــسمعي والــبصري لـلقرآن الـكريـم والـسنة الـنبويـة"
        features={aboutFeatures}
      />

      {/* Divider between About and Recorded Mushafs */}
      <div className="bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border-t border-border" />
        </div>
      </div>

      {/* Recorded Mushafs + Featured: Always server-side rendering */}
      <RecordedMushafsSection
        id="recorded-mushafs"
        title="المصاحف المرتلة"
        description="استمع إلى القرآن الكريم بأصوات نخبة من أفضل القراء في العالم العربي والإسلامي"
        mushafs={mushafs}
        viewAllHref={`${prefix}/recitations`}
      />
      <FeaturedRecitationsSection
        title="التلاوات المميزة"
        description="استمع لمجموعة مختارة من أجمل التلاوات القرآنية"
        recitations={recitations}
        viewAllHref={`${prefix}/recitations`}
        detailsHrefBase={`${prefix}/recitations`}
      />

      {/* Reciters Section: Always server-side rendering */}
      <RecitersSection
        id="reciters"
        title="قراء المركز"
        description="نخبة من أفضل القراء في المملكة العربية السعودية والعالم العربي والإسلامي"
        reciters={reciters}
      />

      {/* Divider between Reciters and Sponsors */}
      <div className="bg-white">
        <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8">
          <div className="border-t border-border" />
        </div>
      </div>


      {/* Sponsors Section - Commented out as requested, logos merged into Partners carousel */}
      {/* 
      <SponsorsSection
        title="شركاء النجاح"
        sponsors={sponsors}
      />
      */}

      {/* Partners Section - Relocated to bottom before Statistics */}
      <PartnersSection title="شركاء النجاح" />

      {/* Statistics Section */}
      {tenant.content.statistics && tenant.content.statistics.length > 0 && (
        <StatisticsSection
          title="إحصائيات المركز"
          description="أرقام تعكس ثقة الملايين في خدماتنا لنشر كتاب الله الكريم"
          statistics={tenant.content.statistics}
        />
      )}
    </PageLayout>
  );
}
