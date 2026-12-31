import React from "react";
import Link from "next/link";
import Image from "next/image";
import { FaTwitter, FaInstagram, FaTiktok, FaYoutube, FaFacebook } from "react-icons/fa";
import { TenantConfig } from "@/types/tenant.types";
import { isTenQiraahsTemplate } from "@/lib/ten-qiraahs-template";

interface FooterProps {
  tenant: TenantConfig;
  /** Base path for links: '' on custom domain, '/<tenantId>' on path-based */
  basePath?: string;
}

function withBasePath(href: string, basePath: string): string {
  if (!basePath || !href.startsWith("/")) return href;
  return basePath + href;
}

/* ── External link icon (small, for inline use) ── */
function ExternalLinkIcon({ className }: { className?: string }) {
  return (
    <svg
      width="10"
      height="10"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden
    >
      <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
      <polyline points="15 3 21 3 21 9" />
      <line x1="10" y1="14" x2="21" y2="3" />
    </svg>
  );
}

/* ── Inline SVG icons (stroke-style, white, 24×24) ── */

function XIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M1.94353 2.21547C2.05038 2.00649 2.2653 1.875 2.5 1.875H6.66667C6.86736 1.875 7.05584 1.97137 7.17334 2.13407L11.2867 7.82945L17.0581 2.05806C17.3021 1.81398 17.6979 1.81398 17.9419 2.05806C18.186 2.30214 18.186 2.69786 17.9419 2.94194L12.028 8.85589L18.0067 17.1341C18.1441 17.3243 18.1633 17.5756 18.0565 17.7845C17.9496 17.9935 17.7347 18.125 17.5 18.125H13.3333C13.1326 18.125 12.9442 18.0286 12.8267 17.8659L8.71333 12.1706L2.94194 17.9419C2.69787 18.186 2.30214 18.186 2.05806 17.9419C1.81398 17.6979 1.81398 17.3021 2.05806 17.0581L7.97201 11.1441L1.99333 2.86593C1.85591 2.67566 1.83668 2.42444 1.94353 2.21547ZM3.72235 3.125L13.6529 16.875H16.2777L6.3471 3.125H3.72235Z"
        fill="white"
      />
    </svg>
  );
}

/* ── Icon button wrapper (32×32 bordered square) ── */
function IconButton({
  href,
  label,
  children,
}: {
  href?: string;
  label: string;
  children: React.ReactNode;
}) {
  const cls =
    "flex items-center justify-center size-8 rounded-xs border border-white/40 shrink-0 hover:bg-white/10 transition-colors";
  if (href) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className={cls}
        aria-label={label}
      >
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={cls} aria-label={label}>
      {children}
    </button>
  );
}

export const Footer: React.FC<FooterProps> = ({ tenant, basePath = "" }) => {
  const { template, branding, content } = tenant;
  const footer = content.footer;

  if (template === "saudi-center") {
    return (
      <footer className="bg-[var(--footer-bg,#14110C)] text-white" dir="rtl">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-10 pb-6 flex flex-col gap-12">
          {/* ═══════ Top: 4 link columns ═══════
              RTL: start = right. First flex child → rightmost.
              DOM order: ملخص, روابط مهمة, الاتصال والدعم, تابعنا على
              Visual (RTL): ملخص(right) … تابعنا على(left) ✓ */}
          <div className="flex flex-wrap gap-6 pt-4 pb-10">
            {/* Column 1 — ملخص (rightmost in RTL) */}
            <div className="flex-1 min-w-[180px] flex flex-col gap-2 items-start">
              <div className="w-full border-b border-white/30 pb-2">
                <p className="text-md font-medium text-start">ملخص</p>
              </div>
              <div className="flex flex-col gap-2 items-start text-sm">
                <Link
                  href={withBasePath("/about", basePath)}
                  className="hover:underline"
                >
                  حول المركز
                </Link>
                <Link
                  href={withBasePath("/privacy", basePath)}
                  className="hover:underline"
                >
                  الخصوصية وشروط الاستخدام
                </Link>
                <Link
                  href={withBasePath("/how-to-use", basePath)}
                  className="hover:underline"
                >
                  كيفية استخدام المنصة
                </Link>
                <Link
                  href={withBasePath("/news", basePath)}
                  className="hover:underline"
                >
                  الأخبار والأحداث
                </Link>
                <Link
                  href={withBasePath("/sla", basePath)}
                  className="hover:underline"
                >
                  إحصائيات اتفاقية مستوى الخدمة
                </Link>
              </div>
            </div>

            {/* Column 2 — روابط مهمة */}
            <div className="flex-1 min-w-[180px] flex flex-col gap-2 items-start">
              <div className="w-full border-b border-white/30 pb-2">
                <p className="text-md font-medium text-start">روابط مهمة</p>
              </div>
              <div className="flex flex-col gap-2 items-start text-sm">
                <Link
                  href={withBasePath("/about", basePath)}
                  className="hover:underline"
                >
                  من نحن
                </Link>
                <Link
                  href={withBasePath("/contact", basePath)}
                  className="hover:underline"
                >
                  تواصل معنا
                </Link>
                <Link
                  href={withBasePath("/faq", basePath)}
                  className="hover:underline"
                >
                  الأسئلة الشائعة
                </Link>
                <Link
                  href={withBasePath("/terms", basePath)}
                  className="hover:underline"
                >
                  الشروط
                </Link>
                <Link
                  href={withBasePath("/privacy", basePath)}
                  className="hover:underline"
                >
                  الخصوصية
                </Link>
              </div>
            </div>

            {/* Column 3 — الاتصال والدعم */}
            <div className="flex-1 min-w-[180px] flex flex-col gap-2 items-start">
              <div className="w-full border-b border-white/30 pb-2">
                <p className="text-md font-medium text-start">الاتصال والدعم</p>
              </div>
              <div className="flex flex-col gap-2 items-start text-sm">
                <Link
                  href={withBasePath("/cookies", basePath)}
                  className="hover:underline"
                >
                  إعدادات ملفات تعريف الارتباط
                </Link>
                <Link
                  href={withBasePath("/contact", basePath)}
                  className="hover:underline"
                >
                  تواصل معنا
                </Link>
                <Link
                  href={withBasePath("/share", basePath)}
                  className="hover:underline"
                >
                  شارك معنا
                </Link>
                <Link
                  href={withBasePath("/complaints", basePath)}
                  className="hover:underline"
                >
                  تقديم شكوى
                </Link>
                <Link
                  href={withBasePath("/report", basePath)}
                  className="hover:underline"
                >
                  الإبلاغ عن الفساد
                </Link>
              </div>
            </div>

            {/* Column 4 — تابعنا على + أدوات الاتاحة (leftmost in RTL) */}
            <div className="flex-1 min-w-[180px] flex flex-col gap-8 items-start">
              {/* Social media */}
              <div className="w-full flex flex-col gap-2 items-start">
                <div className="w-full border-b border-white/30 pb-2">
                  <p className="text-md font-medium text-start">تابعنا على</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <IconButton
                    href="https://x.com/SaudiQHC"
                    label="X (Twitter)"
                  >
                    <XIcon />
                  </IconButton>
                  <IconButton
                    href="https://www.youtube.com/@SaudiQHC"
                    label="YouTube"
                  >
                    <FaYoutube size={20} aria-hidden />
                  </IconButton>
                  <IconButton
                    href="https://www.facebook.com/SaudiQHC"
                    label="Facebook"
                  >
                    <FaFacebook size={20} aria-hidden />
                  </IconButton>
                </div>
              </div>
            </div>
          </div>

          {/* ═══════ Bottom: Legal (start/right) + Logo (end/left) ═══════
              RTL flex-row: first child → right, last child → left.
              DOM order: Legal first → right, Logo second → left ✓ */}
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between py-4">
            {/* Legal info — at start (right in RTL) */}
            <div className="flex flex-col gap-6 items-start">
              {/* Quick links row */}
              <div className="flex flex-wrap gap-4 items-center text-sm">
                <Link
                  href="/sitemap.xml"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="underline hover:no-underline"
                >
                  خريطة الموقع
                </Link>
              </div>

              {/* Copyright & last modified */}
              <div className="flex flex-col gap-2 items-start">
                <p className="text-sm font-semibold text-start">
                  {footer.copyright ||
                    "جميع الحقوق محفوظة لهيئة الحكومة الرقمية © 2024"}
                </p>
                <p className="text-sm text-start">
                  تاريخ آخر تعديل: ١٢ شعبان ١٤٤٧ - Feb 10, 2026
                </p>
              </div>
            </div>

            {/* Logos — at end (left in RTL) */}
            <div className="flex items-center gap-6 shrink-0">
              <div className="relative h-[40px] w-[200px] sm:h-[44px] sm:w-[266px]">
                <Image
                  src="/logos/full-logo-dark-bg.svg"
                  alt={tenant.name}
                  fill
                  className="object-contain"
                  sizes="266px"
                />
              </div>
              <a
                href="https://www.vision2030.gov.sa/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="رؤية السعودية 2030"
              >
                <Image
                  src="/logos/2030-vision-logo.svg"
                  alt="رؤية السعودية 2030"
                  width={112}
                  height={76}
                  className="h-[44px] w-auto"
                />
              </a>
            </div>
          </div>
        </div>
      </footer>
    );
  }

  if (isTenQiraahsTemplate(template)) {
    const footerLogo = branding.logo;

    /* Social link labels for ten-qiraahs footer (icon + Arabic text), 28×28 icons */
    const tahbeerSocialMap: Record<
      string,
      { label: string; icon: React.ReactNode }
    > = {
      youtube: {
        label: "يوتيوب",
        icon: (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
            className=" shrink-0"
          >
            <path
              d="M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33 2.78 2.78 0 001.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.33 29 29 0 00-.46-5.33z"
              stroke="black"
              strokeWidth="1.5"
              fill="none"
              strokeLinejoin="round"
            />
            <path d="M9.75 15.02l5.75-3.27-5.75-3.27v6.54z" fill="black" />
          </svg>
        ),
      },
      twitter: {
        label: "تويتر",
        icon: (
          <svg
            width="28"
            height="28"
            viewBox="0 0 20 20"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
            className=" shrink-0"
          >
            <path
              fillRule="evenodd"
              clipRule="evenodd"
              d="M1.94353 2.21547C2.05038 2.00649 2.2653 1.875 2.5 1.875H6.66667C6.86736 1.875 7.05584 1.97137 7.17334 2.13407L11.2867 7.82945L17.0581 2.05806C17.3021 1.81398 17.6979 1.81398 17.9419 2.05806C18.186 2.30214 18.186 2.69786 17.9419 2.94194L12.028 8.85589L18.0067 17.1341C18.1441 17.3243 18.1633 17.5756 18.0565 17.7845C17.9496 17.9935 17.7347 18.125 17.5 18.125H13.3333C13.1326 18.125 12.9442 18.0286 12.8267 17.8659L8.71333 12.1706L2.94194 17.9419C2.69787 18.186 2.30214 18.186 2.05806 17.9419C1.81398 17.6979 1.81398 17.3021 2.05806 17.0581L7.97201 11.1441L1.99333 2.86593C1.85591 2.67566 1.83668 2.42444 1.94353 2.21547ZM3.72235 3.125L13.6529 16.875H16.2777L6.3471 3.125H3.72235Z"
              fill="black"
            />
          </svg>
        ),
      },
      instagram: {
        label: "إنستغرام",
        icon: (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
            className=" shrink-0"
          >
            <path
              d="M2.5 12C2.5 16.4783 2.5 18.7175 3.89124 20.1088C5.28249 21.5 7.52166 21.5 12 21.5C16.4783 21.5 18.7175 21.5 20.1088 20.1088C21.5 18.7175 21.5 16.4783 21.5 12C21.5 7.52166 21.5 5.28249 20.1088 3.89124C18.7175 2.5 16.4783 2.5 12 2.5C7.52166 2.5 5.28249 2.5 3.89124 3.89124C2.5 5.28249 2.5 7.52166 2.5 12Z"
              stroke="black"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
            <path
              d="M16.5 12C16.5 9.51472 14.4853 7.5 12 7.5C9.51472 7.5 7.5 9.51472 7.5 12C7.5 14.4853 9.51472 16.5 12 16.5C14.4853 16.5 16.5 14.4853 16.5 12Z"
              stroke="black"
              strokeWidth="1.5"
            />
            <path
              d="M17.5078 17.4997L17.4988 17.4997"
              stroke="black"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      facebook: {
        label: "فيسبوك",
        icon: (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
            className=" shrink-0"
          >
            <path
              d="M14 9.5V7.5C14 6.39543 14.8954 5.5 16 5.5H18V2H16C12.6863 2 10 4.68629 10 8V9.5H7V13H10V22H14V13H17L18 9.5H14Z"
              stroke="black"
              strokeWidth="1.5"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
      tiktok: {
        label: "تيك توك",
        icon: (
          <svg
            width="28"
            height="28"
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden
            className=" shrink-0"
          >
            <path
              d="M14.5 4v9.25a3.75 3.75 0 11-3.75-3.75"
              stroke="black"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M14.5 7.5c1.1 1.15 2.6 1.85 4.25 1.95"
              stroke="black"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        ),
      },
    };

    /* ── Qiraat archive footer (paper / gold rule / verdigris social) ── */
    if (template === "qiraat") {
      const qiraatSocialMap: Record<
        string,
        { label: string; icon: React.ReactNode }
      > = {
        youtube: {
          label: "يوتيوب",
          icon: (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
              <path d="M22.54 6.42a2.78 2.78 0 00-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 00-1.94 2A29 29 0 001 11.75a29 29 0 00.46 5.33 2.78 2.78 0 001.94 2c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 001.94-2 29 29 0 00.46-5.33 29 29 0 00-.46-5.33z" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinejoin="round" />
              <path d="M9.75 15.02l5.75-3.27-5.75-3.27v6.54z" fill="currentColor" />
            </svg>
          ),
        },
        twitter: {
          label: "تويتر",
          icon: (
            <svg width="28" height="28" viewBox="0 0 20 20" fill="none" aria-hidden className="shrink-0">
              <path fillRule="evenodd" clipRule="evenodd" d="M1.94353 2.21547C2.05038 2.00649 2.2653 1.875 2.5 1.875H6.66667C6.86736 1.875 7.05584 1.97137 7.17334 2.13407L11.2867 7.82945L17.0581 2.05806C17.3021 1.81398 17.6979 1.81398 17.9419 2.05806C18.186 2.30214 18.186 2.69786 17.9419 2.94194L12.028 8.85589L18.0067 17.1341C18.1441 17.3243 18.1633 17.5756 18.0565 17.7845C17.9496 17.9935 17.7347 18.125 17.5 18.125H13.3333C13.1326 18.125 12.9442 18.0286 12.8267 17.8659L8.71333 12.1706L2.94194 17.9419C2.69787 18.186 2.30214 18.186 2.05806 17.9419C1.81398 17.6979 1.81398 17.3021 2.05806 17.0581L7.97201 11.1441L1.99333 2.86593C1.85591 2.67566 1.83668 2.42444 1.94353 2.21547ZM3.72235 3.125L13.6529 16.875H16.2777L6.3471 3.125H3.72235Z" fill="currentColor" />
            </svg>
          ),
        },
        instagram: {
          label: "إنستغرام",
          icon: (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
              <path d="M2.5 12C2.5 16.4783 2.5 18.7175 3.89124 20.1088C5.28249 21.5 7.52166 21.5 12 21.5C16.4783 21.5 18.7175 21.5 20.1088 20.1088C21.5 18.7175 21.5 16.4783 21.5 12C21.5 7.52166 21.5 5.28249 20.1088 3.89124C18.7175 2.5 16.4783 2.5 12 2.5C7.52166 2.5 5.28249 2.5 3.89124 3.89124C2.5 5.28249 2.5 7.52166 2.5 12Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
              <path d="M16.5 12C16.5 9.51472 14.4853 7.5 12 7.5C9.51472 7.5 7.5 9.51472 7.5 12C7.5 14.4853 9.51472 16.5 12 16.5C14.4853 16.5 16.5 14.4853 16.5 12Z" stroke="currentColor" strokeWidth="1.5" />
              <path d="M17.5078 17.4997L17.4988 17.4997" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
        },
        facebook: {
          label: "فيسبوك",
          icon: (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
              <path d="M14 9.5V7.5C14 6.39543 14.8954 5.5 16 5.5H18V2H16C12.6863 2 10 4.68629 10 8V9.5H7V13H10V22H14V13H17L18 9.5H14Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
            </svg>
          ),
        },
        tiktok: {
          label: "تيك توك",
          icon: (
            <svg width="28" height="28" viewBox="0 0 24 24" fill="none" aria-hidden className="shrink-0">
              <path d="M14.5 4v9.25a3.75 3.75 0 11-3.75-3.75" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M14.5 7.5c1.1 1.15 2.6 1.85 4.25 1.95" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          ),
        },
      };

      return (
        <footer className="bg-[var(--color-paper,#E6E2D8)]" dir="rtl">
          <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 md:pt-[61px] pb-8 flex flex-col">
            <div
              className="h-px w-full max-w-[120px] mx-auto lg:mx-0 mb-8 bg-[var(--color-rule-gold,#A68B4B)] opacity-50"
              aria-hidden="true"
            />
            <div className="flex flex-col lg:flex-row lg:justify-between gap-8 lg:gap-12 pb-10 sm:pb-12">
              <div className="flex flex-col gap-3 items-center lg:items-start text-center lg:text-start lg:max-w-[387px] shrink-0">
                <div className="relative w-[91px] h-[91px]">
                  <Image
                    src={footerLogo}
                    alt={tenant.name}
                    fill
                    className="object-contain"
                    sizes="91px"
                  />
                </div>
                <p className="text-[14px] font-normal text-[var(--color-foreground)] leading-[1.5]">
                  {footer.description}
                </p>
              </div>

              <div className="flex justify-center lg:justify-end flex-wrap sm:flex-nowrap gap-8 sm:gap-[53px] flex-1">
                {footer.social && footer.social.length > 0 && (
                  <div className="flex flex-col gap-[18px] items-center lg:items-start">
                    <p className="text-[16px] font-semibold text-[var(--color-foreground)] leading-[1.5]">
                      تابعنا
                    </p>
                    <div className="flex flex-row flex-wrap gap-5 sm:gap-8 items-center justify-center lg:justify-start text-[var(--color-primary)]">
                      {footer.social.map((s) => {
                        const mapped = qiraatSocialMap[s.platform.toLowerCase()];
                        if (!mapped) return null;
                        return (
                          <a
                            key={s.platform}
                            href={s.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center gap-3 min-h-11 py-1.5 hover:opacity-70 transition-opacity"
                            aria-label={mapped.label}
                          >
                            {mapped.icon}
                            <span className="text-[14px] sm:text-[16px] font-normal text-[var(--color-foreground)] leading-[1.5]">
                              {mapped.label}
                            </span>
                          </a>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>

            <div className="border-t border-[var(--color-rule-gold,#A68B4B)]/35" />

            <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6">
              <p className="text-[12px] text-[var(--color-text-paragraph)] leading-[1.5] text-center sm:text-start">
                {footer.copyright || "© 2024 جميع الحقوق محفوظة."}
              </p>
            </div>
          </div>
        </footer>
      );
    }

    return (
      <footer className="bg-[#f6f4f1]" dir="rtl">
        <div className="mx-auto w-full max-w-[1280px] px-4 sm:px-6 lg:px-8 pt-10 sm:pt-14 md:pt-[61px] pb-6 flex flex-col">
          {/* ═══════ Top section: logo+description  |  link columns ═══════ */}
          <div className="flex flex-col lg:flex-row lg:justify-between gap-8 lg:gap-12 pb-10 sm:pb-12">
            {/* Right side (start in RTL): Logo + description — centered on mobile */}
            <div className="flex flex-col gap-3 items-center lg:items-start text-center lg:text-start lg:max-w-[387px] shrink-0">
              <div className="relative w-[91px] h-[91px]">
                <Image
                  src={footerLogo}
                  alt={tenant.name}
                  fill
                  className="object-contain"
                  sizes="91px"
                />
              </div>
              <p className="text-[14px] font-normal text-black leading-[1.5]">
                {footer.description}
              </p>
            </div>

            {/* Left side (end in RTL): social links — centered on mobile */}
            <div className="flex justify-center lg:justify-end flex-wrap sm:flex-nowrap gap-8 sm:gap-[53px] flex-1">
              {/* Link groups from config (عنا, المصادر, etc.) — HIDDEN */}
              {/* {footer.links?.map((linkGroup, index) => (
                <div key={index} className="flex flex-col gap-[18px] items-start">
                  <p className="text-[16px] font-semibold text-black leading-[1.5]">
                    {linkGroup.label}
                  </p>
                  <div className="flex flex-col gap-[10px] items-start">
                    {linkGroup.items.map((item, itemIndex) => (
                      <Link
                        key={itemIndex}
                        href={withBasePath(item.href, basePath)}
                        className="text-[12px] font-normal text-black leading-[1.5] hover:underline"
                      >
                        {item.text}
                      </Link>
                    ))}
                  </div>
                </div>
              ))} */}

              {/* تواصل معنا — HIDDEN */}
              {/* {footer.contact && (
                <div className="flex flex-col gap-[18px] items-start">
                  <p className="text-[16px] font-semibold text-black leading-[1.5]">
                    تواصل معنا
                  </p>
                  <div className="flex flex-col gap-[10px] items-start">
                    {footer.contact.email && (
                      <a href={`mailto:${footer.contact.email}`} className="text-[12px] font-normal text-black leading-[1.5] hover:underline">
                        {footer.contact.email}
                      </a>
                    )}
                    {footer.contact.phone && (
                      <a href={`tel:${footer.contact.phone}`} className="text-[12px] font-normal text-black leading-[1.5] hover:underline">
                        {footer.contact.phone}
                      </a>
                    )}
                  </div>
                </div>
              )} */}

              {/* تابعنا — social links in one row, bigger, centered on mobile */}
              {footer.social && footer.social.length > 0 && (
                <div className="flex flex-col gap-[18px] items-center lg:items-start">
                  <p className="text-[16px] font-semibold text-black leading-[1.5]">
                    تابعنا
                  </p>
                  <div className="flex flex-row flex-wrap gap-5 sm:gap-8 items-center justify-center lg:justify-start">
                    {footer.social.map((s) => {
                      const mapped = tahbeerSocialMap[s.platform.toLowerCase()];
                      if (!mapped) return null;
                      return (
                        <a
                          key={s.platform}
                          href={s.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="flex items-center gap-3 py-[5px] hover:opacity-70 transition-opacity"
                          aria-label={mapped.label}
                        >
                          {mapped.icon}
                          <span className="text-[14px] sm:text-[16px] font-normal text-black leading-[1.5]">
                            {mapped.label}
                          </span>
                        </a>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ═══════ Divider ═══════ */}
          <div className="border-t border-[#ebe8e8]" />

          {/* ═══════ Bottom bar: copyright (start) + footer links (end) ═══════ */}
          <div className="flex flex-col sm:flex-row justify-between items-center gap-4 pt-6">
            <div className="flex flex-col gap-2 items-center sm:items-start">
              {/* Copyright — start side (right in RTL) */}
              <p className="text-[12px] text-[#6a6a6a] leading-[1.5]">
                {footer.copyright || "© 2024 جميع الحقوق محفوظة."}
              </p>
              {/* Itqan CMS attribution — Tahbeer only */}
              <p className="text-[12px] text-[#6a6a6a] leading-[1.5] text-center sm:text-start">
                <span>مبني بإستخدام </span>
                <a
                  href="https://cms.itqan.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline inline-flex items-center gap-0.5"
                >
                  <span>نظام إدارة المحتوى القرآني</span>
                  <ExternalLinkIcon className="shrink-0 ms-0.5 text-[#6a6a6a]" />
                </a>
                <span> من </span>
                <a
                  href="https://community.itqan.dev"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:underline inline-flex items-center gap-0.5"
                >
                  <span>مجتمع إتقان لتقنيات القرآن</span>
                  <ExternalLinkIcon className="shrink-0 ms-0.5 text-[#6a6a6a]" />
                </a>
              </p>
            </div>
            {/* Footer quick links — end side (left in RTL) — HIDDEN */}
            {/* <div className="flex flex-wrap gap-6 items-center">
              <Link href={withBasePath('/privacy', basePath)} className="text-[12px] text-[#6a6a6a] leading-[1.5] hover:underline">
                سياسة الخصوصية
              </Link>
              <Link href={withBasePath('/terms', basePath)} className="text-[12px] text-[#6a6a6a] leading-[1.5] hover:underline">
                شروط الخدمة
              </Link>
              <Link href={withBasePath('/cookies', basePath)} className="text-[12px] text-[#6a6a6a] leading-[1.5] hover:underline">
                إعدادات ملفات تعريف الارتباط
              </Link>
            </div> */}
          </div>
        </div>
      </footer>
    );
  }

  // Default template
  const socialLinks = {
    twitter: footer.social?.find((s) => s.platform.toLowerCase() === "twitter")
      ?.url,
    instagram: footer.social?.find(
      (s) => s.platform.toLowerCase() === "instagram",
    )?.url,
    tiktok: footer.social?.find((s) => s.platform.toLowerCase() === "tiktok")
      ?.url,
  };
  const copyright =
    footer.copyright ||
    `© ${new Date().getFullYear()} ${tenant.name}. جميع الحقوق محفوظة.`;

  return (
    <footer className="bg-white border-t border-gray-200">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-12 mb-8">
          <div className="lg:col-span-1">
            <div className="mb-6">
              <div className="relative w-48 h-12">
                <Image
                  src={branding.logo}
                  alt={tenant.name}
                  fill
                  className="object-contain"
                />
              </div>
            </div>
            <p className="text-gray-600 text-sm leading-relaxed mb-6">
              {footer.description}
            </p>
            {footer.social && footer.social.length > 0 && (
              <div>
                <p className="text-sm font-medium text-gray-700 mb-4">
                  تابعنا على منصات التواصل الاجتماعي
                </p>
                <div className="flex gap-4">
                  {socialLinks.twitter && (
                    <a
                      href={socialLinks.twitter}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 bg-gray-100 hover:bg-primary hover:text-white rounded-full flex items-center justify-center transition-all duration-200 text-gray-600"
                      aria-label="Twitter"
                    >
                      <FaTwitter size={18} />
                    </a>
                  )}
                  {socialLinks.instagram && (
                    <a
                      href={socialLinks.instagram}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 bg-gray-100 hover:bg-primary hover:text-white rounded-full flex items-center justify-center transition-all duration-200 text-gray-600"
                      aria-label="Instagram"
                    >
                      <FaInstagram size={18} />
                    </a>
                  )}
                  {socialLinks.tiktok && (
                    <a
                      href={socialLinks.tiktok}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-10 h-10 bg-gray-100 hover:bg-primary hover:text-white rounded-full flex items-center justify-center transition-all duration-200 text-gray-600"
                      aria-label="TikTok"
                    >
                      <FaTiktok size={18} />
                    </a>
                  )}
                </div>
              </div>
            )}
          </div>

          {footer.links?.map((linkGroup, index) => (
            <div key={index}>
              <h3 className="text-base font-semibold mb-4 text-gray-900">
                {linkGroup.label}
              </h3>
              <ul className="space-y-3">
                {linkGroup.items.map((item, itemIndex) => (
                  <li key={itemIndex}>
                    <Link
                      href={item.href}
                      className="text-gray-600 hover:text-primary transition-colors duration-200 text-sm"
                    >
                      {item.text}
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="pt-8 border-t border-gray-200 flex flex-col md:flex-row justify-between items-center gap-4">
          <p className="text-gray-500 text-sm text-center md:text-start">
            {copyright}
          </p>
          <div className="flex gap-6 text-sm">
            <Link
              href="/privacy"
              className="text-gray-500 hover:text-primary transition-colors"
            >
              سياسة الخصوصية
            </Link>
            <Link
              href="/terms"
              className="text-gray-500 hover:text-primary transition-colors"
            >
              شروط الخدمة
            </Link>
            <Link
              href="/cookies"
              className="text-gray-500 hover:text-primary transition-colors"
            >
              إعدادات ملفات تعريف الارتباط
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
};
