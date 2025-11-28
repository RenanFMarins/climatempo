import React, { useState, useEffect } from 'react';
import {
  StyleSheet,
  View,
  TextInput,
  TouchableOpacity,
  Text,
  ActivityIndicator,
  SafeAreaView,
  ScrollView,
  Alert,
  FlatList,
} from 'react-native';
import * as Location from 'expo-location';
import { OPENWEATHER_API_KEY } from '@env';
import { styles } from './styles/styles'; 


const API_KEY = OPENWEATHER_API_KEY;
const BASE_URL = 'https://api.openweathermap.org/data/2.5/weather';
const FORECAST_BASE_URL = 'https://api.openweathermap.org/data/2.5/forecast';

export default function App() {
  const [city, setCity] = useState('');
  const [weather, setWeather] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [locationEnabled, setLocationEnabled] = useState(false);

  const weatherIcons = {
    '01d': '☀️',
    '01n': '🌙',
    '02d': '🌤️',
    '02n': '🌤️',
    '03d': '☁️',
    '03n': '☁️',
    '04d': '☁️',
    '04n': '☁️',
    '09d': '🌧️',
    '09n': '🌧️',
    '10d': '🌦️',
    '10n': '🌧️',
    '11d': '⛈️',
    '11n': '⛈️',
    '13d': '❄️',
    '13n': '❄️',
    '50d': '🌫️',
    '50n': '🌫️',
  };

  const getWeatherIcon = (iconCode) => {
    return weatherIcons[iconCode] || '🌡️';
  };

  useEffect(() => {
    requestLocationPermission();
  }, []);

  const requestLocationPermission = async () => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      
      if (status === 'granted') {
        setLocationEnabled(true);
        getLocationAndFetchWeather();
      } else {
        setLocationEnabled(false);
        Alert.alert('Permissão negada', 'Você pode buscar manualmente digitando a cidade');
      }
    } catch (err) {
      console.error('Erro ao solicitar localização:', err);
      setLocationEnabled(false);
    }
  };

  const getLocationAndFetchWeather = async () => {
    try {
      setLoading(true);
      const location = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = location.coords;

      fetchWeatherByCoordinates(latitude, longitude);
    } catch (err) {
      console.error('Erro ao obter localização:', err);
      setError('Erro ao obter localização');
      setLoading(false);
    }
  };

  const groupForecastByDay = (forecastList) => {
    const grouped = {};
    
    forecastList.forEach((item) => {
      const date = new Date(item.dt * 1000);
      const day = date.toLocaleDateString('pt-BR', { 
        weekday: 'short', 
        month: 'short', 
        day: 'numeric' 
      });
      
      if (!grouped[day]) {
        grouped[day] = {
          date: date,
          day: day,
          temps: [],
          icon: item.weather[0].icon,
          description: item.weather[0].description,
        };
      }
      
      grouped[day].temps.push(item.main.temp);
    });

    return Object.values(grouped).map((item) => ({
      ...item,
      minTemp: Math.round(Math.min(...item.temps)),
      maxTemp: Math.round(Math.max(...item.temps)),
    })).slice(0, 5);
  };
  const fetchWeatherByCoordinates = async (latitude, longitude) => {
    try {
      setLoading(true);
      setError(null);
      setWeather(null);
      setForecast(null);

      const weatherResponse = await fetch(
        `${BASE_URL}?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric&lang=pt_br`
      );

      if (!weatherResponse.ok) {
        throw new Error('Erro ao buscar clima');
      }

      const weatherData = await weatherResponse.json();
      setWeather(weatherData);

      const forecastResponse = await fetch(
        `${FORECAST_BASE_URL}?lat=${latitude}&lon=${longitude}&appid=${API_KEY}&units=metric&lang=pt_br`
      );

      if (forecastResponse.ok) {
        const forecastData = await forecastResponse.json();
        const groupedForecast = groupForecastByDay(forecastData.list);
        setForecast(groupedForecast);
      }
    } catch (err) {
      setError(err.message);
      Alert.alert('Erro', err.message || 'Erro ao buscar dados');
    } finally {
      setLoading(false);
    }
  };

  const fetchWeatherByCity = async () => {
    if (!city.trim()) {
      Alert.alert('Erro', 'Digite o nome de uma cidade!');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      setWeather(null);
      setForecast(null);

      const weatherResponse = await fetch(
        `${BASE_URL}?q=${city}&appid=${API_KEY}&units=metric&lang=pt_br`
      );

      if (!weatherResponse.ok) {
        throw new Error('Cidade não encontrada');
      }

      const weatherData = await weatherResponse.json();
      setWeather(weatherData);

      const forecastResponse = await fetch(
        `${FORECAST_BASE_URL}?q=${city}&appid=${API_KEY}&units=metric&lang=pt_br`
      );

      if (forecastResponse.ok) {
        const forecastData = await forecastResponse.json();
        const groupedForecast = groupForecastByDay(forecastData.list);
        setForecast(groupedForecast);
      }
    } catch (err) {
      setError(err.message);
      Alert.alert('Erro', err.message || 'Erro ao buscar dados');
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = () => {
    fetchWeatherByCity();
  };

  const renderForecastDay = ({ item }) => (
    <View style={styles.forecastDay}>
      <Text style={styles.forecastDate}>{item.day}</Text>
      <Text style={styles.forecastIcon}>{getWeatherIcon(item.icon)}</Text>
      <Text style={styles.forecastDesc}>{item.description.substring(0, 10)}</Text>
      <View style={styles.forecastTemps}>
        <Text style={styles.forecastMaxTemp}>{item.maxTemp}°</Text>
        <Text style={styles.forecastMinTemp}>{item.minTemp}°</Text>
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.container}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text style={styles.title}>🌤️ Previsão do Tempo</Text>
        </View>

        {locationEnabled && !weather && (
          <View style={styles.locationStatusContainer}>
            <Text style={styles.locationStatusText}>📍 Buscando sua localização...</Text>
          </View>
        )}

        <View style={styles.searchSection}>
          <TextInput
            style={styles.input}
            placeholder="Digite o nome da cidade"
            placeholderTextColor="#999"
            value={city}
            onChangeText={setCity}
            onSubmitEditing={handleSearch}
            returnKeyType="search"
          />
          <TouchableOpacity
            style={styles.button}
            onPress={handleSearch}
            disabled={loading}
          >
            <Text style={styles.buttonText}>
              {loading ? 'Carregando...' : 'Buscar'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={getLocationAndFetchWeather}
          disabled={loading || !locationEnabled}
        >
          <Text style={styles.locationButtonText}>
            Minha Localização
          </Text>
        </TouchableOpacity>

        {loading && (
          <View style={styles.loadingContainer}>
            <ActivityIndicator size="large" color="#667eea" />
            <Text style={styles.loadingText}>Buscando dados...</Text>
          </View>
        )}

        {error && (
          <View style={styles.errorContainer}>
            <Text style={styles.errorText}>❌ {error}</Text>
          </View>
        )}

        {weather && !loading && (
          <View style={styles.weatherCard}>
            <Text style={styles.cityName}>
              {weather.name}, {weather.sys.country}
            </Text>

            <View style={styles.mainWeatherSection}>
              <Text style={styles.weatherIcon}>
                {getWeatherIcon(weather.weather[0].icon)}
              </Text>
              <View style={styles.tempSection}>
                <Text style={styles.temperature}>
                  {Math.round(weather.main.temp)}°C
                </Text>
                <Text style={styles.description}>
                  {weather.weather[0].description.charAt(0).toUpperCase() +
                    weather.weather[0].description.slice(1)}
                </Text>
              </View>
            </View>

            <View style={styles.detailsGrid}>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Sensação Térmica</Text>
                <Text style={styles.detailValue}>
                  {Math.round(weather.main.feels_like)}°C
                </Text>
              </View>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Umidade</Text>
                <Text style={styles.detailValue}>{weather.main.humidity}%</Text>
              </View>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Pressão</Text>
                <Text style={styles.detailValue}>
                  {weather.main.pressure} hPa
                </Text>
              </View>
              <View style={styles.detailBox}>
                <Text style={styles.detailLabel}>Vento</Text>
                <Text style={styles.detailValue}>
                  {Math.round(weather.wind.speed)} m/s
                </Text>
              </View>
            </View>

            <View style={styles.minMaxSection}>
              <View style={styles.minMaxBox}>
                <Text style={styles.minMaxLabel}>Mínima</Text>
                <Text style={styles.minMaxValue}>
                  {Math.round(weather.main.temp_min)}°C
                </Text>
              </View>
              <View style={styles.minMaxBox}>
                <Text style={styles.minMaxLabel}>Máxima</Text>
                <Text style={styles.minMaxValue}>
                  {Math.round(weather.main.temp_max)}°C
                </Text>
              </View>
            </View>
          </View>
        )}
        {forecast && forecast.length > 0 && !loading && (
          <View style={styles.forecastSection}>
            <FlatList
              data={forecast}
              renderItem={renderForecastDay}
              keyExtractor={(item, index) => index.toString()}
              horizontal
              scrollEnabled
              showsHorizontalScrollIndicator={false}
              style={styles.forecastList}
            />
          </View>
        )}

        {!weather && !loading && !error && (
          <View style={styles.placeholderContainer}>
            <Text style={styles.placeholderIcon}>🔍</Text>
            <Text style={styles.placeholderText}>
              {locationEnabled
                ? 'Permitiu acesso à localização!\nOu digite uma cidade para buscar'
                : 'Digite uma cidade para ver a previsão do tempo'}
            </Text>
          </View>
        )}

        <View style={styles.footer}>
          <Text style={styles.footerText}>
            Dados fornecidos por OpenWeatherMap
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}


