import { Cloud, CloudFog, CloudLightning, CloudRain, CloudDrizzle, Sun, Wind, Flame, type LucideIcon } from 'lucide-react'
import type { WeatherType } from '@/game/core/types'

export const WEATHER_ICON: Record<WeatherType, LucideIcon> = {
  sunny: Sun,
  hot: Flame,
  cloudy: Cloud,
  lightRain: CloudDrizzle,
  heavyRain: CloudRain,
  thunderstorm: CloudLightning,
  fog: CloudFog,
  windy: Wind,
}
