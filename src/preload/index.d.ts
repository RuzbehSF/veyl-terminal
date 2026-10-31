import type { VeylApi } from '@shared/contracts/ipc'

declare global {
  interface Window {
    veyl: VeylApi
  }
}
export {}
