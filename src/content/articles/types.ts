import type { ComponentType } from "react";

export interface Article {
  metaTitle: string;
  metaDescription: string;
  Body: ComponentType;
}
