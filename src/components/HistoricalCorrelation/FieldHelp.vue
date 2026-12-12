<template>
  <PopoverRoot>
    <PopoverTrigger
      type="button"
      :aria-label="`About ${label}`"
      class="group inline-flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50 data-[state=open]:text-foreground"
    >
      <svg
        viewBox="0 0 16 16"
        class="size-4"
        fill="none"
        aria-hidden="true"
      >
        <circle
          cx="8"
          cy="8"
          r="7"
          class="fill-transparent stroke-current transition-colors group-data-[state=open]:fill-current"
          stroke-width="1.25"
        />
        <path
          d="M6.1 6.2a1.95 1.95 0 0 1 3.8.55c0 1.3-1.9 1.55-1.9 2.75"
          class="stroke-current group-data-[state=open]:stroke-primary-foreground"
          stroke-width="1.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
        <circle
          cx="8"
          cy="11.6"
          r="0.85"
          class="fill-current group-data-[state=open]:fill-primary-foreground"
        />
      </svg>
    </PopoverTrigger>
    <PopoverPortal>
      <PopoverContent
        side="top"
        align="center"
        :side-offset="6"
        :collision-padding="12"
        class="z-50 max-w-64 rounded-md bg-primary px-3 py-2 text-xs font-normal normal-case leading-snug tracking-normal text-primary-foreground shadow-md animate-in fade-in-0 zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:zoom-out-95"
      >
        <slot />
        <PopoverArrow class="fill-primary" :width="10" :height="5"/>
      </PopoverContent>
    </PopoverPortal>
  </PopoverRoot>
</template>

<script setup lang="ts">
import {
  PopoverArrow,
  PopoverContent,
  PopoverPortal,
  PopoverRoot,
  PopoverTrigger,
} from "reka-ui";

defineProps<{
  /** Field name, used for the button's accessible name. */
  label: string;
}>();
</script>
