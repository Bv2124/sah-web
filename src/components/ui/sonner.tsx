"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { SahLoaderImage } from "@/components/common/sah-loader"
import { Toaster as Sonner, type ToasterProps } from "sonner"

const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="light"
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <SahLoaderImage size={20} />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius-xl)",
          // Soft brand-toned fills with ink text, the same four tones as the phone app. The icon and the words say
          // what it is, so colour is never the only signal.
          "--success-bg": "#e3eadf",
          "--success-border": "#769382",
          "--success-text": "#34503f",
          "--info-bg": "#e9dec8",
          "--info-border": "#c0c3b9",
          "--info-text": "#34503f",
          "--warning-bg": "#f6e8c8",
          "--warning-border": "#c79a3b",
          "--warning-text": "#34503f",
          "--error-bg": "#f9e1e3",
          "--error-border": "#d93a48",
          "--error-text": "#34503f",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
