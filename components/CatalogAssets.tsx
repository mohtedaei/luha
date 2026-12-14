'use client';

import React from 'react';
import Image, { StaticImageData } from 'next/image';
import { Package } from 'lucide-react';
import adminAvatarImg from '@/src/assets/images/admin_avatar_executive_1797208150217.jpg';
import audioImg from '@/src/assets/images/catalog_item_audio_1797208150667.jpg';
import workspaceImg from '@/src/assets/images/catalog_item_workspace_1797208150515.jpg';
import opticsImg from '@/src/assets/images/catalog_item_optics_1797208150433.jpg';

export const ADMIN_AVATAR = adminAvatarImg;

export const ITEM_IMAGE_PRESETS: Record<
  string,
  { label: string; src: StaticImageData | null }
> = {
  audio: { label: 'صوتيات مكتبية', src: audioImg },
  workspace: { label: 'مكتب وتقنية', src: workspaceImg },
  optics: { label: 'بصريات وتصوير', src: opticsImg },
  none: { label: 'بدون صورة (بطاقة نصية)', src: null },
};

export function ItemThumbnail({
  imageKey,
  title,
  className = 'h-11 w-14',
}: {
  imageKey: string;
  title: string;
  className?: string;
}) {
  const preset = ITEM_IMAGE_PRESETS[imageKey];

  if (!preset || !preset.src) {
    return (
      <div
        className={`flex shrink-0 items-center justify-center border border-slate-200 bg-slate-100 text-slate-400 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-500 ${className}`}
        aria-label={title}
      >
        <Package className="h-4 w-4" />
      </div>
    );
  }

  return (
    <div
      className={`relative shrink-0 overflow-hidden border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-800 ${className}`}
    >
      <Image
        src={preset.src}
        alt={title}
        fill
        sizes="80px"
        referrerPolicy="no-referrer"
        className="object-cover"
      />
    </div>
  );
}
