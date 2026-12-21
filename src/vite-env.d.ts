/// <reference types="vite/client" />
import { DesktopCatAPI } from './shared/types';

declare global {
  interface Window {
    desktopCat?: DesktopCatAPI;
  }
}

export {};
