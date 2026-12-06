import { useEffect, useState } from 'react'
import './App.css'

const WEATHER_CODES = {
  0: 'Clear sky',
  1: 'Mainly clear',
  2: 'Partly cloudy',
  3: 'Overcast',
  45: 'Fog',
  48: 'Depositing rime fog',
  51: 'Light drizzle',
  53: 'Moderate drizzle',
  55: 'Dense drizzle',
  56: 'Light freezing drizzle',
  57: 'Dense freezing drizzle',
  61: 'Slight rain',
  63: 'Moderate rain',
  65: 'Heavy rain',
  66: 'Light freezing rain',
  67: 'Heavy freezing rain',
  71: 'Slight snowfall',
  73: 'Moderate snowfall',
  75: 'Heavy snowfall',
  77: 'Snow grains',
  80: 'Slight rain showers',
  81: 'Moderate rain showers',
  82: 'Violent rain showers',
  85: 'Slight snow showers',
  86: 'Heavy snow showers',
  95: 'Thunderstorm',
  96: 'Thunderstorm with slight hail',
  99: 'Thunderstorm with heavy hail',
}

function useClock() {
  const [now, setNow] = useState(new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])
  return now
}

function usePosition() {
  const [position, setPosition] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.')
      return
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        setPosition({
          latitude: pos.coords.latitude,
          longitude: pos.coords.longitude,
        }),
      (err) => setError(`Location unavailable: ${err.message}`),
      { timeout: 10000 },
    )
  }, [])
  return { position, error }
}

function usePlaceName(position) {
  const [place, setPlace] = useState(null)
  useEffect(() => {
    if (!position) return
    const { latitude, longitude } = position
    fetch(
      `https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${latitude}&longitude=${longitude}&localityLanguage=en`,
    )
      .then((res) => res.json())
      .then((data) => {
        const parts = [data.city || data.locality, data.principalSubdivision, data.countryName].filter(Boolean)
        setPlace(parts.join(', ') || null)
      })
      .catch(() => setPlace(null))
  }, [position])
  return place
}

function useWeather(position) {
  const [weather, setWeather] = useState(null)
  const [error, setError] = useState(null)
  useEffect(() => {
    if (!position) return
    const { latitude, longitude } = position
    const url =
      `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}` +
      '&current=temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m' +
      '&timezone=auto'
    fetch(url)
      .then((res) => {
        if (!res.ok) throw new Error(`Weather request failed (${res.status})`)
        return res.json()
      })
      .then((data) => setWeather(data.current))
      .catch((err) => setError(err.message))
  }, [position])
  return { weather, error }
}

function App() {
  const now = useClock()
  const { position, error: positionError } = usePosition()
  const place = usePlaceName(position)
  const { weather, error: weatherError } = useWeather(position)

  return (
    <main className="app">
      <h1>Where &amp; When</h1>

      <section className="card">
        <h2>Location</h2>
        {positionError && <p className="error">{positionError}</p>}
        {!position && !positionError && <p>Detecting your location…</p>}
        {position && (
          <>
            {place && <p className="place">{place}</p>}
            <p className="coords">
              {position.latitude.toFixed(4)}°, {position.longitude.toFixed(4)}°
            </p>
          </>
        )}
      </section>

      <section className="card">
        <h2>Current Time</h2>
        <p className="clock">{now.toLocaleTimeString()}</p>
        <p className="date">{now.toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</p>
      </section>

      <section className="card">
        <h2>Weather</h2>
        {weatherError && <p className="error">{weatherError}</p>}
        {!weather && !weatherError && <p>Loading weather…</p>}
        {weather && (
          <>
            <p className="temp">{Math.round(weather.temperature_2m)}°C</p>
            <p className="condition">{WEATHER_CODES[weather.weather_code] ?? 'Unknown conditions'}</p>
            <ul className="details">
              <li>Feels like {Math.round(weather.apparent_temperature)}°C</li>
              <li>Humidity {weather.relative_humidity_2m}%</li>
              <li>Wind {weather.wind_speed_10m} km/h</li>
            </ul>
          </>
        )}
      </section>

      <footer>
        <p>Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noreferrer">Open-Meteo</a> · Deployed with AWS Amplify</p>
      </footer>
    </main>
  )
}

export default App
