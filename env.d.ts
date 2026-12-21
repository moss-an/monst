/// <reference types="vite/client" />

declare module "*.csv?raw" {
  const content: string;
  export default content;
}

declare const __ENABLE_DYNAMIC_FEATURES__: boolean;
