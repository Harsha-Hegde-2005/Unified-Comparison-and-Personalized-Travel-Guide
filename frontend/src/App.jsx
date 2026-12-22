import React, { useState, useEffect, useRef, useCallback, useMemo, Fragment } from "react";
import heroImg from "./assets/hero.jpg";
import RideModeModal from "./RideModeModal";
import JourneyLoadingOverlay from "./components/JourneyLoadingOverlay";
import PremiumJourneyHub from "./components/PremiumJourneyHub";
import { SmartSuggestionToast, SmartSuggestionsModal } from "./components/SmartSuggestionToast";
import RideCalendarView from "./components/RideCalendarView";
import PartnerSimulationStudio from "./components/PartnerSimulationStudio";
import { formatPlaceName } from "./utils/placeFormat";

import { API_BASE_URL } from "./config";

/* ─────────────────────────────────────────────────────────────
   CONFIG
───────────────────────────────────────────────────────────── */
const API_BASE = API_BASE_URL;
const getGoogleMapsKey = () => {
  return localStorage.getItem("gmaps_api_key") || window._backendGmapsKey || import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "YOUR_GOOGLE_MAPS_API_KEY";
};

const originalFetch = window.fetch;
window.fetch = async (url, options = {}) => {
  const urlStr = String(url);
  if (urlStr.startsWith(API_BASE) || urlStr.startsWith("/")) {
    const key = getGoogleMapsKey();
    if (key && key !== "YOUR_GOOGLE_MAPS_API_KEY") {
      options.headers = {
        ...options.headers,
        "X-Google-Maps-Key": key
      };
    }
  }
  return originalFetch(url, options);
};

/* ─────────────────────────────────────────────────────────────
   DESIGN TOKENS
───────────────────────────────────────────────────────────── */
let currentTheme = 'light';

const LIGHT_C = {
  bg: "#f4f5fa", surface: "#ffffff", card: "#ffffff",
  border: "#eef0f6", border2: "#e2e4ed",
  text: "#1a1625", muted: "#7d788a", dim: "#f3f1f7",
  accent: "#7c3aed", metro: "#8b5cf6",
  green: "#10b981", red: "#ef4444", yellow: "#f59e0b",
};

const DARK_C = {
  bg: "#090a0f",
  surface: "#12131a",
  card: "#12131a",
  border: "#1f212e",
  border2: "#2d3042",
  text: "#f1f3f9",
  muted: "#949ba8",
  dim: "#171923",
  accent: "#a855f7",
  metro: "#a78bfa",
  green: "#34d399",
  red: "#f87171",
  yellow: "#fbbf24",
};

const C = {
  get bg() { return currentTheme === 'light' ? LIGHT_C.bg : DARK_C.bg; },
  get surface() { return currentTheme === 'light' ? LIGHT_C.surface : DARK_C.surface; },
  get card() { return currentTheme === 'light' ? LIGHT_C.card : DARK_C.card; },
  get border() { return currentTheme === 'light' ? LIGHT_C.border : DARK_C.border; },
  get border2() { return currentTheme === 'light' ? LIGHT_C.border2 : DARK_C.border2; },
  get text() { return currentTheme === 'light' ? LIGHT_C.text : DARK_C.text; },
  get muted() { return currentTheme === 'light' ? LIGHT_C.muted : DARK_C.muted; },
  get dim() { return currentTheme === 'light' ? LIGHT_C.dim : DARK_C.dim; },
  get accent() { return currentTheme === 'light' ? LIGHT_C.accent : DARK_C.accent; },
  get metro() { return currentTheme === 'light' ? LIGHT_C.metro : DARK_C.metro; },
  get green() { return currentTheme === 'light' ? LIGHT_C.green : DARK_C.green; },
  get red() { return currentTheme === 'light' ? LIGHT_C.red : DARK_C.red; },
  get yellow() { return currentTheme === 'light' ? LIGHT_C.yellow : DARK_C.yellow; },
};

const MC = {
  bmtc: { label: "BMTC Bus", short: "BUS", color: "#f97316", bg: "#1a0f06", icon: "bus", line: "Ordinary · Vajra · AC" },
  metro: { label: "Namma Metro", short: "METRO", color: "#8b5cf6", bg: "#100c1a", icon: "metro", line: "Green · Purple · Yellow · Pink" },
  cab: { label: "Cab / Auto", short: "CAB", color: "#f59e0b", bg: "#1a1200", icon: "cab", line: "Namma Yatri · Ola · Uber · Rapido" },
  car: { label: "Own Vehicle", short: "CAR", color: "#10b981", bg: "#051510", icon: "car", line: "Fuel + Parking est." },
  multimodal: { label: "Multimodal Transit", short: "MULTI", color: "#ec4899", bg: "#1c0d18", icon: "transfer", line: "Bus + Metro + Auto combos" },
  bicycle: { label: "Cycling", short: "CYCLE", color: "#06b6d4", bg: "#022329", icon: "bicycle", line: "Eco-friendly & healthy" },
  walk: { label: "Walking", short: "WALK", color: "#6b7a99", bg: "#11141a", icon: "walk", line: "Healthy and carbon-free" },
};

/* ─────────────────────────────────────────────────────────────
   POPULAR VEHICLE MODELS CATALOG
───────────────────────────────────────────────────────────── */
const POPULAR_VEHICLES = [
  // Toyota
  { brand: "Toyota", name: "Toyota Innova Crysta", fuel: "Diesel", eff: 12.0, type: "car" },
  { brand: "Toyota", name: "Toyota Innova Hycross", fuel: "Petrol", eff: 16.1, type: "car" },
  { brand: "Toyota", name: "Toyota Innova Hycross Hybrid", fuel: "Petrol", eff: 23.2, type: "car" },
  { brand: "Toyota", name: "Toyota Fortuner", fuel: "Diesel", eff: 10.5, type: "car" },
  { brand: "Toyota", name: "Toyota Fortuner Petrol", fuel: "Petrol", eff: 9.0, type: "car" },
  { brand: "Toyota", name: "Toyota Fortuner Legender", fuel: "Diesel", eff: 10.5, type: "car" },
  { brand: "Toyota", name: "Toyota Urban Cruiser Hyryder", fuel: "Petrol", eff: 21.1, type: "car" },
  { brand: "Toyota", name: "Toyota Urban Cruiser Hyryder Hybrid", fuel: "Petrol", eff: 27.9, type: "car" },
  { brand: "Toyota", name: "Toyota Glanza", fuel: "Petrol", eff: 22.3, type: "car" },
  { brand: "Toyota", name: "Toyota Glanza CNG", fuel: "CNG", eff: 30.6, type: "car" },
  { brand: "Toyota", name: "Toyota Rumion", fuel: "Petrol", eff: 20.5, type: "car" },
  { brand: "Toyota", name: "Toyota Rumion CNG", fuel: "CNG", eff: 26.1, type: "car" },
  { brand: "Toyota", name: "Toyota Hilux", fuel: "Diesel", eff: 10.0, type: "car" },
  { brand: "Toyota", name: "Toyota Camry Hybrid", fuel: "Petrol", eff: 19.1, type: "car" },
  { brand: "Toyota", name: "Toyota Vellfire Hybrid", fuel: "Petrol", eff: 19.2, type: "car" },
  { brand: "Toyota", name: "Toyota Land Cruiser 300", fuel: "Diesel", eff: 8.5, type: "car" },
  { brand: "Toyota", name: "Toyota Corolla Altis", fuel: "Petrol", eff: 15.0, type: "car" },
  { brand: "Toyota", name: "Toyota Corolla Altis Diesel", fuel: "Diesel", eff: 21.3, type: "car" },
  { brand: "Toyota", name: "Toyota Etios", fuel: "Diesel", eff: 23.5, type: "car" },
  { brand: "Toyota", name: "Toyota Etios Liva", fuel: "Petrol", eff: 17.5, type: "car" },
  { brand: "Toyota", name: "Toyota Yaris", fuel: "Petrol", eff: 17.1, type: "car" },
  { brand: "Toyota", name: "Toyota RAV4 Hybrid", fuel: "Petrol", eff: 21.5, type: "car" },
  { brand: "Toyota", name: "Toyota Prius", fuel: "Petrol", eff: 24.5, type: "car" },
  { brand: "Toyota", name: "Toyota bZ4X EV", fuel: "EV", eff: 6.2, type: "car" },

  // Maruti Suzuki
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Swift", fuel: "Petrol", eff: 24.8, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Swift CNG", fuel: "CNG", eff: 32.8, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Baleno", fuel: "Petrol", eff: 22.3, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Baleno CNG", fuel: "CNG", eff: 30.6, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Brezza", fuel: "Petrol", eff: 17.3, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Brezza CNG", fuel: "CNG", eff: 25.5, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Fronx", fuel: "Petrol", eff: 21.5, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Fronx CNG", fuel: "CNG", eff: 28.5, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Grand Vitara", fuel: "Petrol", eff: 21.1, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Grand Vitara Hybrid", fuel: "Petrol", eff: 27.9, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Ertiga", fuel: "Petrol", eff: 20.5, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Ertiga CNG", fuel: "CNG", eff: 26.1, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Dzire", fuel: "Petrol", eff: 24.5, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Dzire CNG", fuel: "CNG", eff: 33.7, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Wagon R", fuel: "Petrol", eff: 24.3, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Wagon R CNG", fuel: "CNG", eff: 34.0, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Alto K10", fuel: "Petrol", eff: 24.9, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Alto K10 CNG", fuel: "CNG", eff: 33.8, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Jimny", fuel: "Petrol", eff: 16.9, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Celerio", fuel: "Petrol", eff: 25.2, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Invicto Hybrid", fuel: "Petrol", eff: 23.2, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki XL6", fuel: "Petrol", eff: 20.9, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Ciaz", fuel: "Petrol", eff: 20.6, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Ignis", fuel: "Petrol", eff: 20.8, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Eeco", fuel: "Petrol", eff: 19.7, type: "car" },
  { brand: "Maruti Suzuki", name: "Maruti Suzuki Eeco CNG", fuel: "CNG", eff: 27.0, type: "car" },

  // Hyundai
  { brand: "Hyundai", name: "Hyundai Creta", fuel: "Petrol", eff: 17.4, type: "car" },
  { brand: "Hyundai", name: "Hyundai Creta Diesel", fuel: "Diesel", eff: 21.8, type: "car" },
  { brand: "Hyundai", name: "Hyundai Venue", fuel: "Petrol", eff: 17.5, type: "car" },
  { brand: "Hyundai", name: "Hyundai Venue Diesel", fuel: "Diesel", eff: 22.7, type: "car" },
  { brand: "Hyundai", name: "Hyundai i20", fuel: "Petrol", eff: 20.0, type: "car" },
  { brand: "Hyundai", name: "Hyundai Grand i10 Nios", fuel: "Petrol", eff: 20.7, type: "car" },
  { brand: "Hyundai", name: "Hyundai Grand i10 Nios CNG", fuel: "CNG", eff: 27.3, type: "car" },
  { brand: "Hyundai", name: "Hyundai Exter", fuel: "Petrol", eff: 19.4, type: "car" },
  { brand: "Hyundai", name: "Hyundai Exter CNG", fuel: "CNG", eff: 27.1, type: "car" },
  { brand: "Hyundai", name: "Hyundai Verna", fuel: "Petrol", eff: 18.6, type: "car" },
  { brand: "Hyundai", name: "Hyundai Alcazar", fuel: "Diesel", eff: 18.1, type: "car" },
  { brand: "Hyundai", name: "Hyundai Tucson", fuel: "Diesel", eff: 18.0, type: "car" },
  { brand: "Hyundai", name: "Hyundai Ioniq 5 EV", fuel: "EV", eff: 6.5, type: "car" },
  { brand: "Hyundai", name: "Hyundai Kona Electric", fuel: "EV", eff: 6.2, type: "car" },
  { brand: "Hyundai", name: "Hyundai Aura", fuel: "Petrol", eff: 20.5, type: "car" },
  { brand: "Hyundai", name: "Hyundai Aura CNG", fuel: "CNG", eff: 28.0, type: "car" },

  // Tata
  { brand: "Tata", name: "Tata Nexon", fuel: "Petrol", eff: 17.4, type: "car" },
  { brand: "Tata", name: "Tata Nexon Diesel", fuel: "Diesel", eff: 23.2, type: "car" },
  { brand: "Tata", name: "Tata Nexon EV", fuel: "EV", eff: 7.2, type: "car" },
  { brand: "Tata", name: "Tata Punch", fuel: "Petrol", eff: 20.0, type: "car" },
  { brand: "Tata", name: "Tata Punch CNG", fuel: "CNG", eff: 26.9, type: "car" },
  { brand: "Tata", name: "Tata Punch EV", fuel: "EV", eff: 7.5, type: "car" },
  { brand: "Tata", name: "Tata Harrier", fuel: "Diesel", eff: 16.8, type: "car" },
  { brand: "Tata", name: "Tata Safari", fuel: "Diesel", eff: 16.3, type: "car" },
  { brand: "Tata", name: "Tata Curvv", fuel: "Petrol", eff: 18.0, type: "car" },
  { brand: "Tata", name: "Tata Curvv EV", fuel: "EV", eff: 7.0, type: "car" },
  { brand: "Tata", name: "Tata Tiago", fuel: "Petrol", eff: 20.0, type: "car" },
  { brand: "Tata", name: "Tata Tiago CNG", fuel: "CNG", eff: 26.4, type: "car" },
  { brand: "Tata", name: "Tata Tiago EV", fuel: "EV", eff: 7.8, type: "car" },
  { brand: "Tata", name: "Tata Tigor", fuel: "Petrol", eff: 19.6, type: "car" },
  { brand: "Tata", name: "Tata Tigor EV", fuel: "EV", eff: 7.6, type: "car" },
  { brand: "Tata", name: "Tata Altroz", fuel: "Petrol", eff: 19.3, type: "car" },
  { brand: "Tata", name: "Tata Altroz Diesel", fuel: "Diesel", eff: 23.6, type: "car" },
  { brand: "Tata", name: "Tata Altroz CNG", fuel: "CNG", eff: 26.2, type: "car" },

  // Mahindra
  { brand: "Mahindra", name: "Mahindra Thar", fuel: "Diesel", eff: 15.2, type: "car" },
  { brand: "Mahindra", name: "Mahindra Thar Petrol", fuel: "Petrol", eff: 12.4, type: "car" },
  { brand: "Mahindra", name: "Mahindra Thar Roxx", fuel: "Diesel", eff: 14.5, type: "car" },
  { brand: "Mahindra", name: "Mahindra Scorpio-N", fuel: "Diesel", eff: 15.0, type: "car" },
  { brand: "Mahindra", name: "Mahindra Scorpio Classic", fuel: "Diesel", eff: 14.4, type: "car" },
  { brand: "Mahindra", name: "Mahindra XUV700", fuel: "Diesel", eff: 16.5, type: "car" },
  { brand: "Mahindra", name: "Mahindra XUV700 Petrol", fuel: "Petrol", eff: 12.8, type: "car" },
  { brand: "Mahindra", name: "Mahindra XUV 3XO", fuel: "Petrol", eff: 18.8, type: "car" },
  { brand: "Mahindra", name: "Mahindra XUV 3XO Diesel", fuel: "Diesel", eff: 20.6, type: "car" },
  { brand: "Mahindra", name: "Mahindra XUV400 EV", fuel: "EV", eff: 6.8, type: "car" },
  { brand: "Mahindra", name: "Mahindra Bolero", fuel: "Diesel", eff: 16.0, type: "car" },
  { brand: "Mahindra", name: "Mahindra Bolero Neo", fuel: "Diesel", eff: 17.2, type: "car" },

  // Kia
  { brand: "Kia", name: "Kia Seltos", fuel: "Petrol", eff: 17.0, type: "car" },
  { brand: "Kia", name: "Kia Seltos Diesel", fuel: "Diesel", eff: 20.7, type: "car" },
  { brand: "Kia", name: "Kia Sonet", fuel: "Petrol", eff: 18.4, type: "car" },
  { brand: "Kia", name: "Kia Sonet Diesel", fuel: "Diesel", eff: 22.3, type: "car" },
  { brand: "Kia", name: "Kia Carens", fuel: "Petrol", eff: 16.5, type: "car" },
  { brand: "Kia", name: "Kia Carens Diesel", fuel: "Diesel", eff: 21.3, type: "car" },
  { brand: "Kia", name: "Kia EV6", fuel: "EV", eff: 6.4, type: "car" },
  { brand: "Kia", name: "Kia Carnival", fuel: "Diesel", eff: 14.8, type: "car" },

  // Honda
  { brand: "Honda", name: "Honda City", fuel: "Petrol", eff: 17.8, type: "car" },
  { brand: "Honda", name: "Honda City e:HEV Hybrid", fuel: "Petrol", eff: 27.1, type: "car" },
  { brand: "Honda", name: "Honda Elevate", fuel: "Petrol", eff: 16.9, type: "car" },
  { brand: "Honda", name: "Honda Amaze", fuel: "Petrol", eff: 18.6, type: "car" },
  { brand: "Honda", name: "Honda Civic", fuel: "Petrol", eff: 16.5, type: "car" },

  // Volkswagen & Skoda
  { brand: "Volkswagen", name: "Volkswagen Virtus", fuel: "Petrol", eff: 19.4, type: "car" },
  { brand: "Volkswagen", name: "Volkswagen Taigun", fuel: "Petrol", eff: 18.2, type: "car" },
  { brand: "Volkswagen", name: "Volkswagen Polo", fuel: "Petrol", eff: 18.2, type: "car" },
  { brand: "Skoda", name: "Skoda Slavia", fuel: "Petrol", eff: 19.4, type: "car" },
  { brand: "Skoda", name: "Skoda Kushaq", fuel: "Petrol", eff: 18.2, type: "car" },
  { brand: "Skoda", name: "Skoda Kylaq", fuel: "Petrol", eff: 19.0, type: "car" },
  { brand: "Skoda", name: "Skoda Octavia", fuel: "Petrol", eff: 15.8, type: "car" },
  { brand: "Skoda", name: "Skoda Superb", fuel: "Petrol", eff: 15.1, type: "car" },
  { brand: "Skoda", name: "Skoda Kodiaq", fuel: "Petrol", eff: 12.7, type: "car" },

  // MG
  { brand: "MG", name: "MG Hector", fuel: "Petrol", eff: 13.7, type: "car" },
  { brand: "MG", name: "MG Hector Diesel", fuel: "Diesel", eff: 15.5, type: "car" },
  { brand: "MG", name: "MG Astor", fuel: "Petrol", eff: 15.4, type: "car" },
  { brand: "MG", name: "MG Windsor EV", fuel: "EV", eff: 7.5, type: "car" },
  { brand: "MG", name: "MG ZS EV", fuel: "EV", eff: 7.0, type: "car" },
  { brand: "MG", name: "MG Comet EV", fuel: "EV", eff: 8.5, type: "car" },

  // Tesla & Luxury
  { brand: "Tesla", name: "Tesla Model 3", fuel: "EV", eff: 7.5, type: "car" },
  { brand: "Tesla", name: "Tesla Model Y", fuel: "EV", eff: 6.8, type: "car" },
  { brand: "Tesla", name: "Tesla Model S", fuel: "EV", eff: 6.2, type: "car" },
  { brand: "Tesla", name: "Tesla Model X", fuel: "EV", eff: 5.5, type: "car" },
  { brand: "BMW", name: "BMW 3 Series", fuel: "Petrol", eff: 15.3, type: "car" },
  { brand: "BMW", name: "BMW 3 Series Diesel", fuel: "Diesel", eff: 20.3, type: "car" },
  { brand: "BMW", name: "BMW X1", fuel: "Petrol", eff: 16.3, type: "car" },
  { brand: "BMW", name: "BMW i4 EV", fuel: "EV", eff: 6.5, type: "car" },
  { brand: "Mercedes", name: "Mercedes-Benz C-Class", fuel: "Petrol", eff: 16.9, type: "car" },
  { brand: "Mercedes", name: "Mercedes-Benz C-Class Diesel", fuel: "Diesel", eff: 23.0, type: "car" },
  { brand: "Mercedes", name: "Mercedes-Benz GLA", fuel: "Petrol", eff: 17.4, type: "car" },
  { brand: "Mercedes", name: "Mercedes-Benz EQE EV", fuel: "EV", eff: 5.8, type: "car" },
  { brand: "Audi", name: "Audi A4", fuel: "Petrol", eff: 17.4, type: "car" },
  { brand: "Audi", name: "Audi Q3", fuel: "Petrol", eff: 15.0, type: "car" },
  { brand: "Audi", name: "Audi Q5", fuel: "Petrol", eff: 13.4, type: "car" },

  // Two Wheelers (Bikes / Scooters / EVs)
  { brand: "Royal Enfield", name: "Royal Enfield Classic 350", fuel: "Petrol", eff: 37.0, type: "bike" },
  { brand: "Royal Enfield", name: "Royal Enfield Hunter 350", fuel: "Petrol", eff: 36.2, type: "bike" },
  { brand: "Royal Enfield", name: "Royal Enfield Bullet 350", fuel: "Petrol", eff: 37.0, type: "bike" },
  { brand: "Royal Enfield", name: "Royal Enfield Himalayan 450", fuel: "Petrol", eff: 30.0, type: "bike" },
  { brand: "Royal Enfield", name: "Royal Enfield Meteor 350", fuel: "Petrol", eff: 35.0, type: "bike" },
  { brand: "Honda", name: "Honda Activa 6G", fuel: "Petrol", eff: 50.0, type: "bike" },
  { brand: "Honda", name: "Honda Shine 125", fuel: "Petrol", eff: 55.0, type: "bike" },
  { brand: "Honda", name: "Honda SP 125", fuel: "Petrol", eff: 60.0, type: "bike" },
  { brand: "Hero", name: "Hero Splendor Plus", fuel: "Petrol", eff: 65.0, type: "bike" },
  { brand: "Hero", name: "Hero HF Deluxe", fuel: "Petrol", eff: 65.0, type: "bike" },
  { brand: "Hero", name: "Hero Xpulse 200", fuel: "Petrol", eff: 40.0, type: "bike" },
  { brand: "TVS", name: "TVS Jupiter", fuel: "Petrol", eff: 50.0, type: "bike" },
  { brand: "TVS", name: "TVS Apache RTR 160", fuel: "Petrol", eff: 45.0, type: "bike" },
  { brand: "TVS", name: "TVS Raider 125", fuel: "Petrol", eff: 57.0, type: "bike" },
  { brand: "TVS", name: "TVS Ntorq 125", fuel: "Petrol", eff: 47.0, type: "bike" },
  { brand: "TVS", name: "TVS iQube EV", fuel: "EV", eff: 25.0, type: "bike" },
  { brand: "Bajaj", name: "Bajaj Pulsar 150", fuel: "Petrol", eff: 47.0, type: "bike" },
  { brand: "Bajaj", name: "Bajaj Pulsar NS200", fuel: "Petrol", eff: 36.0, type: "bike" },
  { brand: "Bajaj", name: "Bajaj Platina 110", fuel: "Petrol", eff: 70.0, type: "bike" },
  { brand: "Bajaj", name: "Bajaj Chetak EV", fuel: "EV", eff: 24.0, type: "bike" },
  { brand: "Yamaha", name: "Yamaha MT-15", fuel: "Petrol", eff: 48.0, type: "bike" },
  { brand: "Yamaha", name: "Yamaha R15 V4", fuel: "Petrol", eff: 45.0, type: "bike" },
  { brand: "Suzuki", name: "Suzuki Access 125", fuel: "Petrol", eff: 50.0, type: "bike" },
  { brand: "Suzuki", name: "Suzuki Burgman Street", fuel: "Petrol", eff: 48.0, type: "bike" },
  { brand: "KTM", name: "KTM Duke 200", fuel: "Petrol", eff: 35.0, type: "bike" },
  { brand: "KTM", name: "KTM Duke 390", fuel: "Petrol", eff: 28.0, type: "bike" },
  { brand: "Ather", name: "Ather 450X EV", fuel: "EV", eff: 28.0, type: "bike" },
  { brand: "Ather", name: "Ather Rizta EV", fuel: "EV", eff: 27.0, type: "bike" },
  { brand: "Ola", name: "Ola S1 Pro EV", fuel: "EV", eff: 26.0, type: "bike" },
  { brand: "Ola", name: "Ola S1 Air EV", fuel: "EV", eff: 28.0, type: "bike" },
  { brand: "Simple", name: "Simple One EV", fuel: "EV", eff: 30.0, type: "bike" },
  { brand: "Cycle", name: "Bicycle / Cycle", fuel: "EV", eff: 999.0, type: "bike" },
];

/* ─────────────────────────────────────────────────────────────
   ICONS
───────────────────────────────────────────────────────────── */
const P = {
  bus: "M8 6v6m8-6v6M3 16h18M5 4h14a2 2 0 012 2v10a2 2 0 01-2 2H5a2 2 0 01-2-2V6a2 2 0 012-2zM7 20h2m6 0h2",
  metro: "M3 7h18M3 12h18M5 7V5a2 2 0 012-2h10a2 2 0 012 2v2M5 17v2a2 2 0 002 2h10a2 2 0 002-2v-2",
  cab: "M5 17H3a2 2 0 01-2-2V9a2 2 0 012-2h3l2-4h4l2 4h3a2 2 0 012 2v6a2 2 0 01-2 2h-2M7.5 20.5a1.5 1.5 0 100-3 1.5 1.5 0 000 3zm9 0a1.5 1.5 0 100-3 1.5 1.5 0 000 3z",
  car: "M19 17H5M5 17a2 2 0 01-2-2V9a2 2 0 012-2h3l2-3h4l2 3h3a2 2 0 012 2v6a2 2 0 01-2 2",
  walk: "M13 4a1 1 0 100-2 1 1 0 000 2zm-3 15l1-5 2 2v5h2v-6l-2-2 1-4m-2-3l-3 1v4H5v-5l5-2",
  transfer: "M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4",
  clock: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zm0-6v-4l2.5-2.5",
  mappin: "M21 10c0 7-9 13-9 13S3 17 3 10a9 9 0 0118 0zM12 13a3 3 0 100-6 3 3 0 000 6z",
  swap: "M7 16V4m0 0L3 8m4-4l4 4M17 8v12m0 0l4-4m-4 4l-4-4",
  chevron: "M6 9l6 6 6-6",
  check: "M20 6L9 17l-5-5",
  arrow: "M5 12h14M12 5l7 7-7 7",
  now: "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
  save: "M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2zM17 21v-8H7v8M7 3v5h8",
  home: "M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2V9z",
  grid: "M3 3h7v7H3zm11 0h7v7h-7zM3 14h7v7H3zm11 0h7v7h-7z",
  table: "M3 3h18M3 9h18M3 15h18M9 3v18M15 3v18",
  trend: "M23 6l-9.5 9.5-5-5L1 18",
  share: "M4 12v8a2 2 0 002 2h12a2 2 0 002-2v-8M16 6l-4-4-4 4M12 2v13",
  info: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zm0-7v-4m0-4h.01",
  alert: "M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0zM12 9v4m0 4h.01",
  search: "M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z",
  x: "M18 6L6 18M6 6l12 12",
  list: "M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01",
  route: "M3 12h18M3 6h18M3 18h18",
  chat: "M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z",
  bolt: "M13 2L3 14h9l-1 8 10-12h-9l1-8z",
  compass: "M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zm0-15l3.8 8.3-8.3-3.8z",
  gps: "M12 2v3m0 14v3m-10-10h3m14 0h3M12 21a9 9 0 110-18 9 9 0 010 18zm0-5a4 4 0 100-8 4 4 0 000 8z",
  star: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.907c.969 0 1.371 1.24.588 1.81l-3.97 2.88a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.97-2.88a1 1 0 00-1.176 0l-3.97 2.88c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.97-2.88c-.784-.57-.381-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z",
  folder: "M3 7v10a2 2 0 002 2h14a2 2 0 002-2V9a2 2 0 00-2-2h-6l-2-2H5a2 2 0 00-2 2z",
  bell: "M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9",
  rocket: "M15.59 14.37a6 6 0 01-5.84-5.84l4.25-4.25a2 2 0 012.83 0l2.83 2.83a2 2 0 010 2.83l-4.07 4.43zm-7.66.86A11.08 11.08 0 001.5 22.5a.5.5 0 00.5.5h7.13a11.08 11.08 0 007.27-6.43l-4.93-2.34-3.04 1z",
  doc: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z",
  logout: "M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1",
  users: "M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2m16-10a4 4 0 10-8 0 4 4 0 008 0z",
  bot: "M9 3h6M12 3v3M4 11a2 2 0 012-2h12a2 2 0 012 2v7a2 2 0 01-2 2H6a2 2 0 01-2-2v-7zm5 3h.01M15 14h.01M9 17h6",
  user: "M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z",
  sparkles: "M9.663 17h4.673M12 3v1m6.364.364l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z",
  facebook: "M18 2h-3a5 5 0 00-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 011-1h3z",
  twitter: "M23 3a10.9 10.9 0 01-3.14 1.53 4.48 4.48 0 00-7.86 3v1A10.66 10.66 0 013 4s-4 9 5 13a11.64 11.64 0 01-7 2c9 5 20 0 20-11.5a4.5 4.5 0 00-.08-.83A7.72 7.72 0 0023 3z",
  instagram: "M17 2H7a5 5 0 00-5 5v10a5 5 0 005 5h10a5 5 0 005-5V7a5 5 0 00-5-5z M16 11.37A4 4 0 1112.63 8 4 4 0 0116 11.37z M17.5 6.5h.01",
  youtube: "M22.54 6.42a2.78 2.78 0 00-1.95-1.96C18.88 4 12 4 12 4s-6.88 0-8.59.46a2.78 2.78 0 00-1.95 1.96A29 29 0 001 11.54a29 29 0 00.46 5.12 2.78 2.78 0 001.95 1.96C5.12 19.08 12 19.08 12 19.08s6.88 0 8.59 0a2.78 2.78 0 001.95-1.96 29 29 0 00.46-5.12 29 29 0 00-.46-5.12z M9.54 15.08V8l6 3.54-6 3.54z",
  bicycle: "M18.5 17.5a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zm-13 0a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z M12 15h3.5l1.5-4.5H12M12 15l-3-6H5M12 9V6M9.5 6.5h5",
  settings: "M19.14 12.94c.04-.3.06-.61.06-.94s-.02-.64-.07-.94l2.03-1.58c.18-.14.23-.41.12-.61l-1.92-3.32c-.12-.22-.37-.29-.59-.22l-2.39.96c-.5-.38-1.03-.7-1.62-.94l-.36-2.54c-.04-.24-.24-.41-.48-.41h-3.84c-.24 0-.43.17-.47.41l-.36 2.54c-.59.24-1.13.56-1.62.94l-2.39-.96c-.22-.08-.47 0-.59.22L2.74 8.87c-.12.21-.08.47.12.61l2.03 1.58c-.05.3-.07.63-.07.94s.02.64.07.94l-2.03 1.58c-.18.14-.23.41-.12.61l1.92 3.32c.12.22.37.29.59.22l2.39-.96c.5.38 1.03.7 1.62.94l.36 2.54c.05.24.24.41.48.41h3.84c.24 0 .44-.17.47-.41l.36-2.54c.59-.24 1.13-.56 1.62-.94l2.39.96c.22.08.47 0 .59-.22l1.92-3.32c.12-.22.07-.47-.12-.61l-2.01-1.58zM12 15.6c-1.98 0-3.6-1.62-3.6-3.6s1.62-3.6 3.6-3.6 3.6 1.62 3.6 3.6-1.62 3.6-3.6 3.6z",
  menu: "M3 12h18M3 6h18M3 18h18",
  calendar: "M19 4H5a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2V6a2 2 0 00-2-2zM16 2v4M8 2v4M3 10h18",
};


function Ic({ n, s = 16, c = "currentColor", sw = 1.8, style }) {
  return (
    <svg width={s} height={s} viewBox="0 0 24 24" fill="none"
      stroke={c} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" style={style}>
      <path d={P[n] || P.info} />
    </svg>
  );
}

function Pill({ children, color, small }) {
  return (
    <span style={{
      background: color + "22", color, border: `1px solid ${color}44`,
      borderRadius: 20, padding: small ? "2px 8px" : "3px 11px",
      fontSize: small ? 10 : 11, fontWeight: 700,
      whiteSpace: "nowrap", display: "inline-block",
    }}>{children}</span>
  );
}

/* ─────────────────────────────────────────────────────────────
   API LAYER
───────────────────────────────────────────────────────────── */
async function apiCompare(src, dst, time, pref, vehicle, passengers = 1) {
  const res = await fetch(`${API_BASE}/api/compare`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: src,
      destination: dst,
      time: time || null,
      preference: pref,
      vehicle: vehicle || null,
      passengers: Math.max(1, Number(passengers) || 1)
    }),
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  const d = await res.json();
  return d;
}

async function apiAllBuses(src, dst, time) {
  const res = await fetch(`${API_BASE}/api/bmtc/all-buses`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ source: src, destination: dst, time: time || null }),
  });
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

function calculateLiveCountdown(depStr, currentStr) {
  if (!depStr) return null;
  try {
    const parts = depStr.split(":");
    if (parts.length < 2) return null;
    const dh = parseInt(parts[0], 10);
    const dm = parseInt(parts[1], 10);
    if (isNaN(dh) || isNaN(dm)) return null;

    let now;
    if (currentStr && currentStr.includes(":")) {
      const cparts = currentStr.split(":");
      now = parseInt(cparts[0], 10) * 60 + parseInt(cparts[1], 10);
    } else {
      const d = new Date();
      now = d.getHours() * 60 + d.getMinutes();
    }
    let dep = dh * 60 + dm;
    if (dep < now && (now - dep) > 720) {
      dep += 24 * 60; // Midnight rollover
    }
    const diff = dep - now;
    return diff >= 0 ? diff : 0;
  } catch (e) {
    return null;
  }
}

async function apiRouteSearch(route) {
  const res = await fetch(`${API_BASE}/api/bmtc/route-search?route=${encodeURIComponent(route)}`);
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

async function apiLiveBusRoute(route, params = {}) {
  try {
    const qs = new URLSearchParams({ route });
    if (params.boardStop) qs.set("board_stop", params.boardStop);
    if (params.alightStop) qs.set("alight_stop", params.alightStop);
    if (params.force) qs.set("force_refresh", "true");
    const res = await fetch(`${API_BASE}/api/bmtc/live/route?${qs.toString()}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function apiLiveBusNearby(lat, lng, radiusKm = 1.5) {
  try {
    const res = await fetch(`${API_BASE}/api/bmtc/live/nearby?lat=${lat}&lng=${lng}&radius_km=${radiusKm}`);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function apiRouteSuggestions(q) {
  try {
    const res = await fetch(`${API_BASE}/api/bmtc/routes?q=${encodeURIComponent(q)}`);
    if (!res.ok) return [];
    const d = await res.json();
    return d.routes || [];
  } catch { return []; }
}

async function apiMetroTimetable(source = "", time = "") {
  let url = `${API_BASE}/api/timetable/metro`;
  const params = [];
  if (source) params.push(`source=${encodeURIComponent(source)}`);
  if (time) params.push(`time=${encodeURIComponent(time)}`);
  if (params.length > 0) {
    url += "?" + params.join("&");
  }
  const res = await fetch(url);
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

async function apiRouteTimetable(route) {
  const res = await fetch(`${API_BASE}/api/bmtc/route-timetable?route=${encodeURIComponent(route)}`);
  if (!res.ok) throw new Error(`API ${res.status}`);
  return res.json();
}

async function apiStops() {
  try {
    const [b, m] = await Promise.all([
      fetch(`${API_BASE}/api/bmtc/stops`).then(r => r.json()),
      fetch(`${API_BASE}/api/metro/stations`).then(r => r.json()),
    ]);
    const bmtcStops = b.stops || [];
    const metroStations = (m.stations || []).map(s => s.endsWith(" Metro Station") ? s : `${s} Metro Station`);
    return {
      bmtc: bmtcStops,
      metro: metroStations,
      all: [...new Set([...bmtcStops, ...metroStations])].sort(),
    };
  } catch { return { all: [], bmtc: [], metro: [] }; }
}

async function apiStopsCoords(stopsList) {
  try {
    const res = await fetch(`${API_BASE}/api/stops/coords`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ stops: stopsList }),
    });
    if (!res.ok) return {};
    const d = await res.json();
    return d.coordinates || {};
  } catch { return {}; }
}

async function apiSignup(username, password) {
  const res = await fetch(`${API_BASE}/api/auth/signup`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Sign up failed");
  }
  return res.json();
}

async function apiLogin(username, password) {
  const res = await fetch(`${API_BASE}/api/auth/login`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password }),
  });
  if (!res.ok) {
    const err = await res.json();
    throw new Error(err.detail || "Login failed");
  }
  return res.json();
}

async function apiSaveJourney(token, journey) {
  const res = await fetch(`${API_BASE}/api/user/journey`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(journey),
  });
  if (!res.ok) throw new Error("Failed to save journey");
  return res.json();
}

async function apiDeleteJourney(token, journeyId) {
  const res = await fetch(`${API_BASE}/api/user/journey/${journeyId}`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (!res.ok) throw new Error("Failed to delete journey");
  return res.json();
}

async function apiGetDashboard(token) {
  const res = await fetch(`${API_BASE}/api/user/dashboard`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (res.status === 401) throw new Error("Unauthorized");
  if (!res.ok) throw new Error("Failed to fetch dashboard");
  return res.json();
}

async function apiGetCalendar(token) {
  const res = await fetch(`${API_BASE}/api/user/calendar`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (!res.ok) throw new Error("Failed to fetch calendar");
  return res.json();
}

async function apiCreateCalendarReminder(token, payload) {
  const res = await fetch(`${API_BASE}/api/user/calendar/reminders`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to save ride reminder");
  return res.json();
}

async function apiUpdateCalendarReminder(token, id, payload) {
  const res = await fetch(`${API_BASE}/api/user/calendar/reminders/${id}`, {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Failed to update reminder");
  return res.json();
}

async function apiDeleteCalendarReminder(token, id) {
  const res = await fetch(`${API_BASE}/api/user/calendar/reminders/${id}`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to delete reminder");
  return res.json();
}

function getLocalIsoDate() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function parseMapPos(s) {
  if (!s) return "";
  const match = String(s).match(/^\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*$/);
  if (match) {
    return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
  }
  return s + ", Bengaluru";
}

async function apiGetVehicles(token) {
  const res = await fetch(`${API_BASE}/api/user/vehicles`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (res.status === 401) throw new Error("Unauthorized");
  if (!res.ok) throw new Error("Failed to fetch vehicles");
  return res.json();
}

async function apiAddVehicle(token, vehicle) {
  const res = await fetch(`${API_BASE}/api/user/vehicles`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`
    },
    body: JSON.stringify(vehicle),
  });
  if (!res.ok) throw new Error("Failed to add vehicle");
  return res.json();
}

async function apiDeleteVehicle(token, vehicleId) {
  const res = await fetch(`${API_BASE}/api/user/vehicles/${vehicleId}`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (!res.ok) throw new Error("Failed to delete vehicle");
  return res.json();
}

async function apiGetDocuments(token) {
  const res = await fetch(`${API_BASE}/api/user/documents`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (res.status === 401) throw new Error("Unauthorized");
  if (!res.ok) throw new Error("Failed to fetch documents");
  return res.json();
}

async function apiGetDocumentQuota(token) {
  const res = await fetch(`${API_BASE}/api/user/documents/quota`, {
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (!res.ok) return null;
  return res.json();
}

async function apiCompleteJourneyGps(token, payload) {
  const res = await fetch(`${API_BASE}/api/user/journey/complete-gps`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "Authorization": `Bearer ${token}`,
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "GPS completion check failed");
  }
  return res.json();
}

function haversineKm(lat1, lng1, lat2, lng2) {
  const R = 6371.0;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) * Math.cos((lat2 * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(a));
}

async function apiAddDocument(token, formData) {
  const res = await fetch(`${API_BASE}/api/user/documents`, {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${token}`
    },
    body: formData,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || "Failed to upload document");
  }
  return res.json();
}

async function apiDeleteDocument(token, docId) {
  const res = await fetch(`${API_BASE}/api/user/documents/${docId}`, {
    method: "DELETE",
    headers: { "Authorization": `Bearer ${token}` }
  });
  if (!res.ok) throw new Error("Failed to delete document");
  return res.json();
}

/* ─────────────────────────────────────────────────────────────
   LINEAR ROUTE MAP COMPONENT
───────────────────────────────────────────────────────────── */
function LinearRouteMap({ segments, activeMode }) {
  if (!segments || segments.length === 0) {
    return (
      <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: 24, textAlign: "center", color: C.muted, fontSize: 13 }}>
        No route selected. Select a route card to view the linear route map.
      </div>
    );
  }

  const segmentColors = ["#f97316", "#3b82f6", "#ec4899", "#14b8a6", "#eab308", "#ef4444"];

  // Collect all stops from all segments in order
  const stopsList = [];
  segments.forEach((seg, idx) => {
    let color = C.accent;
    const isMetro = seg.type === "metro";
    const isWalk = seg.type === "walk" || (seg.route && seg.route.toLowerCase().includes("walk"));

    if (isMetro) {
      const rName = (seg.route || "").toLowerCase();
      if (rName.includes("green")) color = "#22c55e";
      else if (rName.includes("purple")) color = "#8b5cf6";
      else if (rName.includes("yellow")) color = "#eab308";
      else if (rName.includes("pink")) color = "#ec4899";
      else color = "#8b5cf6";
    } else if (isWalk) {
      color = "#6b7a99";
    } else {
      const transitSegmentIdx = segments.filter((s, sIdx) => sIdx < idx && s.type !== "walk" && !(s.route && s.route.toLowerCase().includes("walk"))).length;
      color = segmentColors[transitSegmentIdx % segmentColors.length];
    }

    const segStops = seg.stops || [];
    if (segStops.length === 0) {
      if (seg.from && seg.to) {
        segStops.push(seg.from, seg.to);
      }
    }

    segStops.forEach((stop, sIdx) => {
      // Avoid duplicate stops at transfer boundary
      if (stopsList.length > 0 && stopsList[stopsList.length - 1].name === stop) {
        stopsList[stopsList.length - 1].isTransfer = true;
        stopsList[stopsList.length - 1].nextColor = color;
        stopsList[stopsList.length - 1].nextRoute = seg.route || "Walk";
        return;
      }
      stopsList.push({
        name: stop,
        color: color,
        route: seg.route || "Walk",
        isFirst: stopsList.length === 0,
        isLast: false,
        isTransfer: sIdx === 0 && stopsList.length > 0,
        type: seg.type
      });
    });
  });

  if (stopsList.length > 0) {
    stopsList[stopsList.length - 1].isLast = true;
  }

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20, minHeight: 340, display: "flex", flexDirection: "column", justifyContent: "center", boxSizing: "border-box" }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 12, letterSpacing: "0.05em" }}>LINEAR STATION TIMELINE (---o---o---)</div>

      {/* Scrollable Track Container */}
      <div style={{ overflowX: "auto", padding: "30px 10px 40px 10px", width: "100%", display: "flex", alignItems: "center", boxSizing: "border-box" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 0, position: "relative" }}>

          {stopsList.map((stop, sIdx) => {
            const isEndpoint = stop.isFirst || stop.isLast;
            const lineColor = stop.nextColor || stop.color;
            const routeLabel = stop.nextRoute || stop.route;
            const isTransfer = stop.isTransfer;

            return (
              <div key={sIdx} style={{ display: "flex", alignItems: "center", position: "relative" }}>

                {/* Station Node Wrapper */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 100, position: "relative", flexShrink: 0 }}>

                  {/* Stop Name Label Above Node */}
                  <div style={{
                    position: "absolute",
                    bottom: 24,
                    width: 130,
                    textAlign: "center",
                    fontSize: isEndpoint || isTransfer ? 12 : 10,
                    fontWeight: isEndpoint || isTransfer ? 700 : 500,
                    color: isEndpoint || isTransfer ? C.text : C.muted,
                    whiteSpace: "normal",
                    lineHeight: "13px",
                    height: 26,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}>
                    {stop.name}
                  </div>

                  {/* Circular Node */}
                  <div style={{
                    width: isEndpoint || isTransfer ? 16 : 10,
                    height: isEndpoint || isTransfer ? 16 : 10,
                    borderRadius: "50%",
                    background: isEndpoint ? stop.color : isTransfer ? "#fff" : stop.color,
                    border: `3px solid ${stop.color}`,
                    zIndex: 2,
                    boxShadow: isEndpoint ? `0 0 0 4px ${stop.color}44` : isTransfer ? `0 0 0 3px ${stop.color}44` : "none",
                    cursor: "pointer"
                  }} title={stop.name} />

                  {/* Label Below Node */}
                  <div style={{
                    position: "absolute",
                    top: 24,
                    fontSize: 9,
                    fontWeight: 800,
                    color: stop.color,
                    letterSpacing: "0.02em"
                  }}>
                    {stop.isFirst ? "START" : stop.isLast ? "DESTINATION" : isTransfer ? "TRANSFER" : "STOP"}
                  </div>
                </div>

                {/* Connection line between nodes */}
                {!stop.isLast && (
                  <div style={{
                    width: 60,
                    height: 5,
                    background: lineColor,
                    position: "relative",
                    zIndex: 1,
                    opacity: 0.85,
                    borderStyle: stop.type === "walk" ? "dashed" : "solid"
                  }}>
                    {/* Route tag label above the line */}
                    <div style={{
                      position: "absolute",
                      top: -16,
                      left: "50%",
                      transform: "translateX(-50%)",
                      fontSize: 8.5,
                      fontWeight: 800,
                      color: lineColor,
                      background: C.surface,
                      border: `1px solid ${lineColor}44`,
                      borderRadius: 4,
                      padding: "1px 5px",
                      whiteSpace: "nowrap"
                    }}>{routeLabel}</div>
                  </div>
                )}
              </div>
            );
          })}

        </div>
      </div>

      <div style={{ fontSize: 10, color: C.muted, textAlign: "center", marginTop: 14 }}>
        ↔ Scroll horizontally to view all intermediate stops.
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   HELPERS & GOOGLE MAPS COMPONENT
───────────────────────────────────────────────────────────── */
function getSegmentIndexForGuideStep(step, guide, segments) {
  if (!guide || !segments) return null;

  // Check if it's a walk step
  const isWalk = step.icon === "walk" || (step.text && step.text.toLowerCase().includes("walk")) || step.nav_url;
  if (isWalk) {
    const walkSteps = guide.filter(s => s.icon === "walk" || (s.text && s.text.toLowerCase().includes("walk")) || s.nav_url);
    const isFirstWalk = walkSteps.length > 0 && walkSteps[0].step === step.step;

    if (isFirstWalk) {
      const firstIdx = segments.findIndex(seg => seg.type === "walk");
      return firstIdx !== -1 ? firstIdx : "temp_start_walk";
    } else {
      let lastIdx = -1;
      for (let i = segments.length - 1; i >= 0; i--) {
        if (segments[i].type === "walk") {
          lastIdx = i;
          break;
        }
      }
      return lastIdx !== -1 ? lastIdx : "temp_end_walk";
    }
  } else if (step.icon === "metro" || step.icon === "bus") {
    const transitSteps = guide.filter(s => s.icon === "bus" || s.icon === "metro");
    const transitStepIdx = transitSteps.findIndex(s => s.step === step.step);
    if (transitStepIdx !== -1) {
      const transitSegments = segments.filter(seg => seg.type === "bmtc" || seg.type === "metro");
      const matchedSeg = transitSegments[transitStepIdx];
      if (matchedSeg) {
        return segments.indexOf(matchedSeg);
      }
    }
  }
  return null;
}

function GoogleMap({ src, dst, segments, activeMode, guide = null, activeSegmentIndex = null, setActiveSegmentIndex = () => { }, useOsm, setUseOsm, isNavigating = false, currentGpsCoords = null, gpsHeading = 0, mapStyle = "dark", liveBuses = [], nearestBus = null, showLiveBuses = true, onToggleLiveBuses = null, onTurnStepsLoaded = null }) {
  const ref = useRef(null);
  const mapRef = useRef(null);
  const osmMapRef = useRef(null);
  const osmLiveLayerRef = useRef(null);
  const [loaded, setLoaded] = useState(false);
  const [osmLoaded, setOsmLoaded] = useState(false);
  const [mapReady, setMapReady] = useState(false); // tracks when mapRef.current is first set
  const [showPassedBuses, setShowPassedBuses] = useState(false);
  const coordsCacheRef = useRef({});
  const directionsCacheRef = useRef({});
  const [userCoords, setUserCoords] = useState(null);

  const handleRecenter = () => {
    if (currentGpsCoords && !isNaN(Number(currentGpsCoords.lat)) && !isNaN(Number(currentGpsCoords.lng))) {
      const lat = Number(currentGpsCoords.lat);
      const lng = Number(currentGpsCoords.lng);
      if (mapRef.current && window.google) {
        mapRef.current.panTo(new window.google.maps.LatLng(lat, lng));
        mapRef.current.setZoom(16.5);
      }
      if (osmMapRef.current && window.L) {
        osmMapRef.current.setView([lat, lng], 16);
      }
      return;
    }

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude;
          const lng = pos.coords.longitude;
          setUserCoords({ lat, lng });
          if (mapRef.current && window.google) {
            mapRef.current.panTo(new window.google.maps.LatLng(lat, lng));
            mapRef.current.setZoom(16.5);
          }
          if (osmMapRef.current && window.L) {
            osmMapRef.current.setView([lat, lng], 16);
          }
        },
        (err) => {
          if (err.code === err.PERMISSION_DENIED) {
            alert("Location access was denied. Please turn on location access in your browser or device settings to center the map.");
          } else {
            alert("Could not access your location. Please check your device GPS / location settings.");
          }
        },
        { enableHighAccuracy: true, timeout: 8000 }
      );
    }
  };

  useEffect(() => {
    const handleFallback = () => {
      setUseOsm(true);
    };
    window.addEventListener("osm_fallback", handleFallback);
    return () => window.removeEventListener("osm_fallback", handleFallback);
  }, [setUseOsm]);

  useEffect(() => {
    window.gm_authFailure = () => {
      console.warn("Google Maps authentication failed. Falling back to OpenStreetMap.");
      window._osmActive = true;
      window.dispatchEvent(new Event("osm_fallback"));
    };

    const key = getGoogleMapsKey();
    if (!key || key === "YOUR_GOOGLE_MAPS_API_KEY") {
      console.warn("No Google Maps API Key provided. Falling back to OpenStreetMap.");
      window._osmActive = true;
      window.dispatchEvent(new Event("osm_fallback"));
      return;
    }

    if (window.google) { setLoaded(true); return; }
    if (document.getElementById("gmaps-script")) {
      const s = document.getElementById("gmaps-script");
      const handleLoad = () => setLoaded(true);
      s.addEventListener("load", handleLoad);
      return () => s.removeEventListener("load", handleLoad);
    }
    const s = document.createElement("script");
    s.id = "gmaps-script";
    s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
    s.async = true;
    s.onload = () => setLoaded(true);
    s.onerror = () => {
      console.warn("Google Maps script failed to load. Falling back to OpenStreetMap.");
      window._osmActive = true;
      window.dispatchEvent(new Event("osm_fallback"));
    };
    document.head.appendChild(s);
  }, []);

  useEffect(() => {
    if (!useOsm) return;
    if (window.L) { setOsmLoaded(true); return; }
    if (document.getElementById("leaflet-script")) {
      const s = document.getElementById("leaflet-script");
      const handleLoad = () => setOsmLoaded(true);
      s.addEventListener("load", handleLoad);
      return () => s.removeEventListener("load", handleLoad);
    }

    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    link.id = "leaflet-css";
    document.head.appendChild(link);

    const s = document.createElement("script");
    s.id = "leaflet-script";
    s.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    s.async = true;
    s.onload = () => setOsmLoaded(true);
    s.onerror = () => {
      console.error("Leaflet script failed to load.");
    };
    document.head.appendChild(s);
  }, [useOsm]);

  useEffect(() => {
    if (activeSegmentIndex === "temp_start_walk" || activeSegmentIndex === "temp_end_walk") {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
          },
          (err) => {
            console.warn("Could not get current location for navigation fallback:", err);
            setUserCoords({ lat: 12.9716, lng: 77.5946 });
          }
        );
      }
    }
  }, [activeSegmentIndex]);

  // Live GPS tracking marker effect
  useEffect(() => {
    if (!isNavigating || !currentGpsCoords) {
      if (window.googleUserMarker) {
        window.googleUserMarker.setMap(null);
        window.googleUserMarker = null;
      }
      if (window.googleUserAccuracyCircle) {
        window.googleUserAccuracyCircle.setMap(null);
        window.googleUserAccuracyCircle = null;
      }
      if (window.osmUserMarker) {
        if (osmMapRef.current) {
          osmMapRef.current.removeLayer(window.osmUserMarker);
        }
        window.osmUserMarker = null;
      }
      if (window.osmUserAccuracyCircle) {
        if (osmMapRef.current) {
          osmMapRef.current.removeLayer(window.osmUserAccuracyCircle);
        }
        window.osmUserAccuracyCircle = null;
      }
      return;
    }

    const lat = Number(currentGpsCoords.lat);
    const lng = Number(currentGpsCoords.lng);

    if (isNaN(lat) || isNaN(lng) || !isFinite(lat) || !isFinite(lng)) {
      return;
    }

    if (mapRef.current && window.google) {
      const map = mapRef.current;
      const pos = new window.google.maps.LatLng(lat, lng);

      map.panTo(pos);

      const arrowSvg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
          <circle cx="18" cy="18" r="7" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
          <path d="M18 2 L25 14 L18 10 L11 14 Z" fill="#2563eb" transform="rotate(${gpsHeading} 18 18)"/>
        </svg>
      `;

      const markerOpts = {
        position: pos,
        map: map,
        title: "Your Location",
        icon: {
          url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(arrowSvg),
          anchor: new window.google.maps.Point(18, 18),
        },
        zIndex: 99999
      };

      if (window.googleUserMarker) {
        window.googleUserMarker.setPosition(pos);
        window.googleUserMarker.setIcon(markerOpts.icon);
      } else {
        window.googleUserMarker = new window.google.maps.Marker(markerOpts);
      }

      if (window.googleUserAccuracyCircle) {
        window.googleUserAccuracyCircle.setCenter(pos);
      } else {
        window.googleUserAccuracyCircle = new window.google.maps.Circle({
          map: map,
          center: pos,
          radius: 30,
          fillColor: "#2563eb",
          fillOpacity: 0.15,
          strokeColor: "#2563eb",
          strokeOpacity: 0.35,
          strokeWeight: 1,
        });
      }
    }

    if (useOsm && osmMapRef.current && window.L) {
      const osmMap = osmMapRef.current;

      osmMap.panTo([lat, lng]);

      const arrowSvgHtml = `
        <div style="transform: rotate(${gpsHeading}deg); transform-origin: 50% 50%; display: flex; align-items: center; justify-content: center; width: 36px; height: 36px;">
          <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 36 36">
            <circle cx="18" cy="18" r="7" fill="#2563eb" stroke="#ffffff" stroke-width="2.5"/>
            <path d="M18 2 L25 14 L18 10 L11 14 Z" fill="#2563eb"/>
          </svg>
        </div>
      `;

      const customIcon = window.L.divIcon({
        html: arrowSvgHtml,
        iconSize: [36, 36],
        iconAnchor: [18, 18],
        className: "leaflet-gps-marker"
      });

      if (window.osmUserMarker) {
        window.osmUserMarker.setLatLng([lat, lng]);
        window.osmUserMarker.setIcon(customIcon);
      } else {
        window.osmUserMarker = window.L.marker([lat, lng], { icon: customIcon, zIndexOffset: 1000 }).addTo(osmMap);
      }

      if (window.osmUserAccuracyCircle) {
        window.osmUserAccuracyCircle.setLatLng([lat, lng]);
      } else {
        window.osmUserAccuracyCircle = window.L.circle([lat, lng], {
          radius: 30,
          color: "#2563eb",
          fillColor: "#2563eb",
          fillOpacity: 0.15,
          weight: 1,
        }).addTo(osmMap);
      }
    }
  }, [isNavigating, currentGpsCoords, gpsHeading, useOsm, osmLoaded, loaded]);

  // Google Maps Dynamic Theme Effect — fires on style change OR after map init
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !window.google || !window.google.maps) return;

    if (mapStyle === "satellite") {
      map.setMapTypeId(window.google.maps.MapTypeId.SATELLITE);
      map.setOptions({ styles: [] });
    } else if (mapStyle === "terrain") {
      map.setMapTypeId(window.google.maps.MapTypeId.TERRAIN);
      map.setOptions({ styles: [] });
    } else if (mapStyle === "light") {
      map.setMapTypeId(window.google.maps.MapTypeId.ROADMAP);
      map.setOptions({ styles: [] });
    } else { // dark
      map.setMapTypeId(window.google.maps.MapTypeId.ROADMAP);
      map.setOptions({
        styles: [
          { elementType: "geometry", stylers: [{ color: "#0f1120" }] },
          { elementType: "labels.text.fill", stylers: [{ color: "#6b7a99" }] },
          { elementType: "labels.text.stroke", stylers: [{ color: "#0f1120" }] },
          { featureType: "road", elementType: "geometry", stylers: [{ color: "#1e2440" }] },
          { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#252d4a" }] },
          { featureType: "water", elementType: "geometry", stylers: [{ color: "#08090f" }] },
          { featureType: "poi", stylers: [{ visibility: "off" }] },
        ]
      });
    }
  }, [mapStyle, loaded, mapReady]);

  // OpenStreetMap Dynamic Tile Layer Effect
  useEffect(() => {
    const osmMap = osmMapRef.current;
    if (!osmMap || !window.L) return;

    const darkTiles = "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}";
    const lightTiles = "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png";
    const satTiles = "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}";
    const terrainTiles = "https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png";

    let tileUrl = darkTiles;
    let attribution = "";
    if (mapStyle === "light") {
      tileUrl = lightTiles;
      attribution = "&copy; <a href=\"https://www.openstreetmap.org/copyright\">OpenStreetMap</a> contributors";
    } else if (mapStyle === "satellite") {
      tileUrl = satTiles;
      attribution = "Tiles &copy; Esri &mdash; Source: Esri, i-cubed, USDA, USGS, AEX, GeoEye, Getmapping, Aerogrid, IGN, IGP, UPR-EGP, and the GIS User Community";
    } else if (mapStyle === "terrain") {
      tileUrl = terrainTiles;
      attribution = 'Map data: &copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors, <a href="http://viewfinderpanoramas.org">SRTM</a> | Map style: &copy; <a href="https://opentopomap.org">OpenTopoMap</a> (<a href="https://creativecommons.org/licenses/by-sa/3.0/">CC-BY-SA</a>)';
    } else {
      tileUrl = darkTiles;
      attribution = 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ &copy; OpenStreetMap contributors';
    }

    osmMap.eachLayer((layer) => {
      if (layer instanceof window.L.TileLayer) {
        osmMap.removeLayer(layer);
      }
    });

    window.L.tileLayer(tileUrl, { attribution }).addTo(osmMap);
  }, [mapStyle, osmLoaded]);

  useEffect(() => {
    if (useOsm) {
      if (!osmLoaded || !ref.current) return;
    } else {
      if (!loaded || !ref.current) return;
    }

    if (!useOsm && !mapRef.current) {
      // Compute initial styles based on current mapStyle prop
      const getInitialStyles = () => {
        if (mapStyle === "satellite") return { mapTypeId: "satellite", styles: [] };
        if (mapStyle === "terrain") return { mapTypeId: "terrain", styles: [] };
        if (mapStyle === "light") return { mapTypeId: "roadmap", styles: [] };
        return {
          mapTypeId: "roadmap",
          styles: [
            { elementType: "geometry", stylers: [{ color: "#0f1120" }] },
            { elementType: "labels.text.fill", stylers: [{ color: "#6b7a99" }] },
            { elementType: "labels.text.stroke", stylers: [{ color: "#0f1120" }] },
            { featureType: "road", elementType: "geometry", stylers: [{ color: "#1e2440" }] },
            { featureType: "road.highway", elementType: "geometry", stylers: [{ color: "#252d4a" }] },
            { featureType: "water", elementType: "geometry", stylers: [{ color: "#08090f" }] },
            { featureType: "poi", stylers: [{ visibility: "off" }] },
          ],
        };
      };
      const initOpts = getInitialStyles();
      mapRef.current = new window.google.maps.Map(ref.current, {
        center: { lat: 12.9716, lng: 77.5946 }, zoom: 12,
        mapTypeId: initOpts.mapTypeId,
        styles: initOpts.styles,
        disableDefaultUI: false,
        zoomControl: true,
        mapTypeControl: false,
        streetViewControl: false,
      });
      window.gMapInstance = mapRef.current;
      setMapReady(true);
    }
    const map = mapRef.current;

    // Collect all stop names from segments to resolve coordinates
    const allStopNames = [];
    if (src) allStopNames.push(src);
    if (dst) allStopNames.push(dst);
    if (segments) {
      segments.forEach(seg => {
        if (seg.from) allStopNames.push(seg.from);
        if (seg.to) allStopNames.push(seg.to);
        if (seg.stops) {
          seg.stops.forEach(st => allStopNames.push(st));
        }
      });
    }

    const uniqueStops = [...new Set(allStopNames)].filter(Boolean);

    const resolveAndRender = async () => {
      const cache = { ...coordsCacheRef.current };
      if (userCoords) {
        cache["current_location"] = userCoords;
      } else {
        cache["current_location"] = { lat: 12.9716, lng: 77.5946 };
      }

      // Auto-parse coordinate formats directly
      uniqueStops.forEach(stop => {
        if (!cache[stop]) {
          let match = String(stop).match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
          if (!match) {
            match = String(stop).match(/^\s*(-?\d+\.?\d*)\s*,\s*(-?\d+\.?\d*)\s*$/);
          }
          if (match) {
            cache[stop] = { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
          }
        }
      });

      const missing = uniqueStops.filter(s => !cache[s]);

      if (missing.length > 0) {
        try {
          const backendCoords = await apiStopsCoords(missing);
          Object.assign(cache, backendCoords);
        } catch (e) {
          console.error("Error fetching stop coords:", e);
        }

        // Fallback geocoding for any still-missing stops
        const stillMissing = uniqueStops.filter(s => !cache[s]);
        if (stillMissing.length > 0) {
          if (!useOsm && window.google && window.google.maps && window.google.maps.Geocoder) {
            const geocoder = new window.google.maps.Geocoder();
            const geocodePromises = stillMissing.map(stopName => {
              return new Promise((resolve) => {
                geocoder.geocode({ address: stopName + ", Bengaluru" }, (res, status) => {
                  if (status === "OK" && res && res[0]) {
                    const loc = res[0].geometry.location;
                    cache[stopName] = { lat: loc.lat(), lng: loc.lng() };
                  }
                  resolve();
                });
              });
            });
            await Promise.all(geocodePromises);
          } else {
            // OSM Geocoding fallback (Nominatim)
            const geocodePromises = stillMissing.map(stopName => {
              return fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(stopName + ", Bengaluru")}&format=json&limit=1`)
                .then(r => r.json())
                .then(data => {
                  if (data && data[0]) {
                    cache[stopName] = { lat: parseFloat(data[0].lat), lng: parseFloat(data[0].lon) };
                  }
                })
                .catch(err => console.warn("OSM geocoding failed for stop:", stopName, err));
            });
            await Promise.all(geocodePromises);
          }
        }
      }

      // Persist resolved stop coordinates in ref so step/segment changes render instantaneously
      Object.keys(cache).forEach((k) => {
        if (k !== "current_location" && cache[k]) {
          coordsCacheRef.current[k] = cache[k];
        }
      });

      if (useOsm && window.L) {
        // Render Leaflet OSM
        if (osmMapRef.current) {
          osmMapRef.current.remove();
          osmMapRef.current = null;
        }
        if (ref.current) {
          ref.current.innerHTML = ""; // Clear any previous Google Map elements to prevent collision
        }

        const osmMap = window.L.map(ref.current).setView([12.9716, 77.5946], 12);
        osmMapRef.current = osmMap;
        window.osmMapInstance = osmMap;

        window.L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}', {
          attribution: 'Tiles &copy; Esri &mdash; Esri, DeLorme, NAVTEQ &copy; OpenStreetMap contributors',
          maxZoom: 20
        }).addTo(osmMap);

        const markers = [];
        const latlngs = [];

        let srcPos = cache[src];
        let dstPos = cache[dst];

        if (srcPos && activeSegmentIndex === null) {
          const m = window.L.circleMarker([srcPos.lat, srcPos.lng], {
            radius: 8,
            fillColor: "#22c55e",
            fillOpacity: 1,
            color: "#ffffff",
            weight: 2
          }).addTo(osmMap).bindPopup(`Start: ${formatPlaceName(src, "Origin")}`);
          markers.push(m);
        }

        if (dstPos && activeSegmentIndex === null) {
          const m = window.L.circleMarker([dstPos.lat, dstPos.lng], {
            radius: 8,
            fillColor: "#ef4444",
            fillOpacity: 1,
            color: "#ffffff",
            weight: 2
          }).addTo(osmMap).bindPopup(`Destination: ${formatPlaceName(dst, "Destination")}`);
          markers.push(m);
        }

        let segmentsToRender = segments || [];
        if (activeSegmentIndex === "temp_start_walk") {
          const destinationStop = segments && segments[0] ? (segments[0].from || "") : (src || "");
          segmentsToRender = [{
            type: "walk",
            route: "Walk",
            from: "current_location",
            to: destinationStop,
            stops: ["current_location", destinationStop]
          }];
        } else if (activeSegmentIndex === "temp_end_walk") {
          const originStop = segments && segments.length > 0 ? (segments[segments.length - 1].to || "") : (dst || "");
          segmentsToRender = [{
            type: "walk",
            route: "Walk",
            from: originStop,
            to: "current_location",
            stops: [originStop, "current_location"]
          }];
        } else if (activeSegmentIndex !== null) {
          segmentsToRender = segments && segments[activeSegmentIndex] ? [segments[activeSegmentIndex]] : [];
        }

        if (segmentsToRender && segmentsToRender.length > 0) {
          const segmentColors = ["#f97316", "#3b82f6", "#ec4899", "#14b8a6", "#eab308", "#ef4444"];
          segmentsToRender.forEach((seg, idx) => {
            let color = C.accent;
            const isMetro = seg.type === "metro";
            const isWalk = seg.type === "walk" || (seg.route && seg.route.toLowerCase().includes("walk"));

            if (isMetro) {
              const rName = (seg.route || "").toLowerCase();
              if (rName.includes("green")) color = "#22c55e";
              else if (rName.includes("purple")) color = "#8b5cf6";
              else if (rName.includes("yellow")) color = "#eab308";
              else if (rName.includes("pink")) color = "#ec4899";
              else color = "#8b5cf6";
            } else if (isWalk) {
              color = "#6b7a99";
            } else {
              const transitSegmentIdx = segmentsToRender.filter((s, sIdx) => sIdx < idx && s.type !== "walk" && !(s.route && s.route.toLowerCase().includes("walk"))).length;
              color = segmentColors[transitSegmentIdx % segmentColors.length];
            }

            const segStops = seg.stops || [];
            const pathCoords = segStops.map(s => cache[s]).filter(Boolean);

            if (pathCoords.length > 1) {
              const leafletPath = pathCoords.map(c => [c.lat, c.lng]);
              window.L.polyline(leafletPath, {
                color: color,
                weight: 5,
                opacity: 0.85,
                dashArray: isWalk ? "5, 10" : undefined
              }).addTo(osmMap);
              leafletPath.forEach(pt => latlngs.push(pt));
            }

            segStops.forEach(stopName => {
              const pos = cache[stopName];
              if (!pos) return;
              latlngs.push([pos.lat, pos.lng]);

              const isStartOfLeg = stopName === seg.from;
              const isEndOfLeg = stopName === seg.to;
              const isTransferStop = isStartOfLeg || isEndOfLeg;

              let markerColor = color;
              if (stopName.toLowerCase() === (src || "").toLowerCase()) {
                markerColor = "#22c55e";
              } else if (stopName.toLowerCase() === (dst || "").toLowerCase()) {
                markerColor = "#ef4444";
              }

              const m = window.L.circleMarker([pos.lat, pos.lng], {
                radius: isTransferStop ? 6 : 4,
                fillColor: isTransferStop ? markerColor : "#ffffff",
                fillOpacity: 1,
                color: isTransferStop ? "#ffffff" : markerColor,
                weight: isTransferStop ? 2 : 1.5
              }).addTo(osmMap).bindPopup(`<strong>${stopName}</strong>${seg.route ? `<br/>Line: ${seg.route}` : ""}`);
              markers.push(m);
            });
          });
        } else {
          if (srcPos && dstPos) {
            window.L.polyline([[srcPos.lat, srcPos.lng], [dstPos.lat, dstPos.lng]], {
              color: activeMode === "walk" ? "#6b7a99" : (activeMode === "bicycle" ? "#06b6d4" : "#3b82f6"),
              weight: 5
            }).addTo(osmMap);
            latlngs.push([srcPos.lat, srcPos.lng], [dstPos.lat, dstPos.lng]);
          }
        }

        if (latlngs.length > 0) {
          osmMap.fitBounds(latlngs, { padding: [30, 30] });
        }
        return;
      }

      // Clear previous map objects
      if (window._utrsMarkers) window._utrsMarkers.forEach(m => m.setMap(null));
      window._utrsMarkers = [];

      if (window._utrsRenderers) window._utrsRenderers.forEach(r => r.setMap(null));
      window._utrsRenderers = [];

      if (window._utrsPolylines) window._utrsPolylines.forEach(p => p.setMap(null));
      window._utrsPolylines = [];

      const bounds = new window.google.maps.LatLngBounds();

      // Plot Start and Destination Markers (Only when not navigating a single segment)
      let srcPos = cache[src];
      let dstPos = cache[dst];

      if (srcPos && activeSegmentIndex === null) {
        const sm = new window.google.maps.Marker({
          map, position: srcPos, title: `Start: ${formatPlaceName(src, "Origin")}`,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: C.green,
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2
          }
        });
        window._utrsMarkers.push(sm);
        bounds.extend(srcPos);
      }

      if (dstPos && activeSegmentIndex === null) {
        const dm = new window.google.maps.Marker({
          map, position: dstPos, title: `Destination: ${formatPlaceName(dst, "Destination")}`,
          icon: {
            path: window.google.maps.SymbolPath.CIRCLE,
            scale: 9,
            fillColor: C.red,
            fillOpacity: 1,
            strokeColor: "#fff",
            strokeWeight: 2
          }
        });
        window._utrsMarkers.push(dm);
        bounds.extend(dstPos);
      }

      // Resolve segments to render dynamically
      let segmentsToRender = segments || [];

      if (activeSegmentIndex === "temp_start_walk") {
        const destinationStop = segments && segments[0] ? (segments[0].from || "") : (src || "");
        segmentsToRender = [{
          type: "walk",
          route: "Walk",
          from: "current_location",
          to: destinationStop,
          stops: ["current_location", destinationStop]
        }];
      } else if (activeSegmentIndex === "temp_end_walk") {
        const originStop = segments && segments.length > 0 ? (segments[segments.length - 1].to || "") : (dst || "");
        segmentsToRender = [{
          type: "walk",
          route: "Walk",
          from: originStop,
          to: "current_location",
          stops: [originStop, "current_location"]
        }];
      } else if (activeSegmentIndex !== null) {
        segmentsToRender = segments && segments[activeSegmentIndex] ? [segments[activeSegmentIndex]] : [];
      }

      // Render segments
      if (segmentsToRender && segmentsToRender.length > 0) {
        const segmentColors = ["#f97316", "#3b82f6", "#ec4899", "#14b8a6", "#eab308", "#ef4444"];

        segmentsToRender.forEach((seg, idx) => {
          let color = C.accent;
          const isMetro = seg.type === "metro";
          const isWalk = seg.type === "walk" || (seg.route && seg.route.toLowerCase().includes("walk"));

          if (isMetro) {
            const rName = (seg.route || "").toLowerCase();
            if (rName.includes("green")) color = "#22c55e";
            else if (rName.includes("purple")) color = "#8b5cf6";
            else if (rName.includes("yellow")) color = "#eab308";
            else if (rName.includes("pink")) color = "#ec4899";
            else color = "#8b5cf6"; // default purple metro
          } else if (isWalk) {
            color = "#6b7a99";
          } else {
            // Alternate colors for transfer transit legs
            const transitSegmentIdx = segmentsToRender.filter((s, sIdx) => sIdx < idx && s.type !== "walk" && !(s.route && s.route.toLowerCase().includes("walk"))).length;
            color = segmentColors[transitSegmentIdx % segmentColors.length];
          }

          const segStops = seg.stops || [];
          const pathCoords = segStops.map(s => cache[s]).filter(Boolean);

          // Plot intermediate stop markers
          segStops.forEach(stopName => {
            const pos = cache[stopName];
            if (!pos) return;
            bounds.extend(pos);

            // Skip global bounds markers ONLY if in overview mode
            const isGlobalBound = stopName.toLowerCase() === (src || "").toLowerCase() || stopName.toLowerCase() === (dst || "").toLowerCase();
            if (isGlobalBound && activeSegmentIndex === null) return;

            const isStartOfLeg = stopName === seg.from;
            const isEndOfLeg = stopName === seg.to;
            const isTransferStop = isStartOfLeg || isEndOfLeg;

            // Highlight start/end if it corresponds to global start/dest
            let markerColor = color;
            if (stopName.toLowerCase() === (src || "").toLowerCase()) {
              markerColor = C.green;
            } else if (stopName.toLowerCase() === (dst || "").toLowerCase()) {
              markerColor = C.red;
            }

            const stopMarker = new window.google.maps.Marker({
              map,
              position: pos,
              title: stopName,
              icon: {
                path: window.google.maps.SymbolPath.CIRCLE,
                scale: isTransferStop ? 6 : 4,
                fillColor: isTransferStop ? markerColor : "#fff",
                fillOpacity: 1,
                strokeColor: isTransferStop ? "#fff" : markerColor,
                strokeWeight: isTransferStop ? 2 : 1.5,
              }
            });

            const info = new window.google.maps.InfoWindow({
              content: `<div style="color:#000;font-size:12px;font-family:sans-serif;padding:2px 4px;"><strong>${stopName}</strong>${seg.route ? `<br/>Line: ${seg.route}` : ""}</div>`
            });
            stopMarker.addListener("mouseover", () => info.open(map, stopMarker));
            stopMarker.addListener("mouseout", () => info.close());
            stopMarker.addListener("click", () => info.open(map, stopMarker));

            window._utrsMarkers.push(stopMarker);
          });

          // Draw the segment line (using DirectionsResult cache for zero-latency turn-by-turn steps)
          const extractTurnSteps = (dirRes) => {
            try {
              const legs = dirRes?.routes?.[0]?.legs || [];
              const stepsOut = [];
              legs.forEach((leg) => {
                (leg.steps || []).forEach((st) => {
                  const cleanText = String(st.instructions || "")
                    .replace(/<[^>]*>/g, " ")
                    .replace(/\s+/g, " ")
                    .trim();
                  const endLoc = st.end_location;
                  stepsOut.push({
                    instruction: cleanText || "Continue",
                    distance: st.distance?.text || "",
                    duration: st.duration?.text || "",
                    maneuver: st.maneuver || "",
                    endLat: typeof endLoc?.lat === "function" ? endLoc.lat() : endLoc?.lat,
                    endLng: typeof endLoc?.lng === "function" ? endLoc.lng() : endLoc?.lng,
                  });
                });
              });
              return stepsOut;
            } catch {
              return [];
            }
          };

          const origSegIdx = segments ? segments.indexOf(seg) : idx;
          if (isMetro) {
            if (pathCoords.length > 1) {
              const poly = new window.google.maps.Polyline({
                map, path: pathCoords, strokeColor: color, strokeWeight: 5, strokeOpacity: 0.9
              });
              window._utrsPolylines.push(poly);
            }
          } else if (isWalk) {
            if (seg.from && seg.to) {
              const walkKey = `WALK:${seg.from}:${seg.to}`;
              const dr = new window.google.maps.DirectionsRenderer({
                map, suppressMarkers: true,
                preserveViewport: activeSegmentIndex === null,
                polylineOptions: {
                  strokeColor: color, strokeWeight: 4, strokeOpacity: 0,
                  icons: [{
                    icon: { path: "M 0,-1 0,1", strokeOpacity: 0.85, scale: 3 },
                    offset: "0", repeat: "14px"
                  }]
                }
              });
              if (directionsCacheRef.current[walkKey]) {
                const cached = directionsCacheRef.current[walkKey];
                dr.setDirections(cached);
                if (onTurnStepsLoaded && origSegIdx >= 0) {
                  onTurnStepsLoaded(origSegIdx, extractTurnSteps(cached));
                }
              } else {
                const ds = new window.google.maps.DirectionsService();
                ds.route({
                  origin: cache[seg.from] || parseMapPos(seg.from),
                  destination: cache[seg.to] || parseMapPos(seg.to),
                  travelMode: "WALKING"
                }, (res, status) => {
                  if (status === "OK") {
                    directionsCacheRef.current[walkKey] = res;
                    dr.setDirections(res);
                    if (onTurnStepsLoaded && origSegIdx >= 0) {
                      onTurnStepsLoaded(origSegIdx, extractTurnSteps(res));
                    }
                  } else {
                    console.warn("Walking DirectionsService failed, drawing straight fallback polyline.", status);
                    if (pathCoords.length > 1) {
                      const poly = new window.google.maps.Polyline({
                        map, path: pathCoords, strokeColor: color, strokeWeight: 4, strokeOpacity: 0,
                        icons: [{
                          icon: { path: "M 0,-1 0,1", strokeOpacity: 0.8, scale: 3 },
                          offset: "0", repeat: "15px"
                        }]
                      });
                      window._utrsPolylines.push(poly);
                    }
                  }
                });
              }
              window._utrsRenderers.push(dr);
            } else if (pathCoords.length > 1) {
              const poly = new window.google.maps.Polyline({
                map, path: pathCoords, strokeColor: color, strokeWeight: 4, strokeOpacity: 0,
                icons: [{
                  icon: { path: "M 0,-1 0,1", strokeOpacity: 0.8, scale: 3 },
                  offset: "0", repeat: "15px"
                }]
              });
              window._utrsPolylines.push(poly);
            }
          } else {
            // Bus, Cab, Car
            if (seg.from && seg.to) {
              const drvKey = `DRV:${seg.route || seg.type}:${seg.from}:${seg.to}:${segStops.length}`;
              const dr = new window.google.maps.DirectionsRenderer({
                map, suppressMarkers: true,
                preserveViewport: activeSegmentIndex === null,
                polylineOptions: { strokeColor: color, strokeWeight: 5, strokeOpacity: 0.88 }
              });

              if (directionsCacheRef.current[drvKey]) {
                const cached = directionsCacheRef.current[drvKey];
                dr.setDirections(cached);
                if (onTurnStepsLoaded && origSegIdx >= 0) {
                  onTurnStepsLoaded(origSegIdx, extractTurnSteps(cached));
                }
              } else {
                const ds = new window.google.maps.DirectionsService();
                let waypoints = [];
                if (segStops.length > 2) {
                  const innerStops = segStops.slice(1, -1);
                  const maxWaypoints = 15;
                  const step = Math.ceil(innerStops.length / maxWaypoints);
                  const sampled = innerStops.filter((_, sidx) => sidx % step === 0);
                  waypoints = sampled.map(stopName => ({
                    location: cache[stopName] || parseMapPos(stopName), stopover: false
                  }));
                }

                ds.route({
                  origin: cache[seg.from] || parseMapPos(seg.from),
                  destination: cache[seg.to] || parseMapPos(seg.to),
                  waypoints: waypoints,
                  optimizeWaypoints: false,
                  travelMode: seg.type === "walk" ? "WALKING" : "DRIVING"
                }, (res, status) => {
                  if (status === "OK") {
                    directionsCacheRef.current[drvKey] = res;
                    dr.setDirections(res);
                    if (onTurnStepsLoaded && origSegIdx >= 0) {
                      onTurnStepsLoaded(origSegIdx, extractTurnSteps(res));
                    }
                  } else {
                    console.warn("Directions failed for segment, falling back to Polyline.", status);
                    if (pathCoords.length > 1) {
                      const poly = new window.google.maps.Polyline({
                        map, path: pathCoords, strokeColor: color, strokeWeight: 5, strokeOpacity: 0.8
                      });
                      window._utrsPolylines.push(poly);
                    }
                  }
                });
              }
              window._utrsRenderers.push(dr);
            }
          }
        });
      } else {
        // Fallback for simple src -> dst driving directions when no segments
        if (srcPos && dstPos) {
          const ds = new window.google.maps.DirectionsService();
          const dr = new window.google.maps.DirectionsRenderer({
            map, suppressMarkers: true,
            preserveViewport: activeSegmentIndex === null,
            polylineOptions: { strokeColor: C.accent, strokeWeight: 5, strokeOpacity: 0.85 }
          });
          ds.route({
            origin: srcPos,
            destination: dstPos,
            travelMode: activeMode === "walk" ? "WALKING" : (activeMode === "bicycle" ? "BICYCLING" : "DRIVING")
          }, (res, status) => { if (status === "OK") dr.setDirections(res); });
          window._utrsRenderers.push(dr);
        }
      }

      if (!bounds.isEmpty()) {
        map.fitBounds(bounds);
        const listener = window.google.maps.event.addListener(map, "idle", () => {
          if (map.getZoom() > 16) map.setZoom(16);
          window.google.maps.event.removeListener(listener);
        });
      }
    };

    resolveAndRender();
  }, [loaded, useOsm, osmLoaded, src, dst, segments, activeMode, activeSegmentIndex, userCoords]);

  // Dedicated lightweight Live BMTC Bus Marker Overlay Effect (updates every ~15s without flickering route)
  useEffect(() => {
    const clearLiveMarkers = () => {
      if (window._utrsLiveMarkers) {
        window._utrsLiveMarkers.forEach(m => m.setMap(null));
      }
      window._utrsLiveMarkers = [];
      if (osmLiveLayerRef.current) {
        try {
          osmLiveLayerRef.current.clearLayers();
        } catch { }
      }
    };

    clearLiveMarkers();
    if (!showLiveBuses || !liveBuses || liveBuses.length === 0) return clearLiveMarkers;

    const compassName = (deg) => {
      if (typeof deg !== "number") return "";
      const dirs = ["North", "Northeast", "East", "Southeast", "South", "Southwest", "West", "Northwest"];
      return dirs[Math.round(((deg % 360) / 45)) % 8];
    };

    const escapeXml = (str) => String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

    const makeBusPillSvgUrl = (text, bg, stroke) => {
      const safe = escapeXml(text);
      const width = Math.max(88, Math.min(185, safe.length * 6.8 + 24));
      const cx = Math.round(width / 2);
      const svg = `
        <svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="34" viewBox="0 0 ${width} 34">
          <rect x="2" y="2" width="${width - 4}" height="24" rx="12" fill="${bg}" stroke="${stroke}" stroke-width="2"/>
          <polygon points="${cx - 5},25 ${cx + 5},25 ${cx},32" fill="${bg}" stroke="${stroke}" stroke-width="1.2"/>
          <text x="${cx}" y="17.5" text-anchor="middle" fill="#ffffff" font-family="system-ui,-apple-system,Segoe UI,sans-serif" font-size="11" font-weight="800">${safe}</text>
        </svg>
      `.trim();
      return {
        url: "data:image/svg+xml;charset=UTF-8," + encodeURIComponent(svg),
        width,
        cx,
      };
    };

    // Never plot opposite_direction buses on route view; show top approaching (+ optional passed)
    const approachingBuses = liveBuses.filter(b => b.direction_status === "approaching" || b.direction_status === "en_route").slice(0, 6);
    const passedBuses = showPassedBuses ? liveBuses.filter(b => b.direction_status === "passed_boarding").slice(0, 4) : [];
    const busesToShow = [...approachingBuses, ...passedBuses];
    if (busesToShow.length === 0) return clearLiveMarkers;

    const recId = nearestBus?.vehicle_id || nearestBus?.vehicle_label;

    if (useOsm && osmLoaded && osmMapRef.current && window.L) {
      const osmMap = osmMapRef.current;
      if (!osmLiveLayerRef.current) {
        osmLiveLayerRef.current = window.L.layerGroup().addTo(osmMap);
      } else if (!osmMap.hasLayer(osmLiveLayerRef.current)) {
        osmLiveLayerRef.current.addTo(osmMap);
      }

      busesToShow.forEach((bus) => {
        if (bus.lat == null || bus.lng == null) return;
        const isPassed = bus.direction_status === "passed_boarding";
        const isRec = !isPassed && (bus.recommended || (recId && (bus.vehicle_id === recId || bus.vehicle_label === recId)));
        const bg = isRec ? "#059669" : isPassed ? "#64748b" : "#ea580c";
        const ring = isRec ? "box-shadow: 0 0 0 4px rgba(16,185,129,0.28), 0 4px 12px rgba(0,0,0,0.35);" : "box-shadow: 0 3px 10px rgba(0,0,0,0.32);";
        const shortRoute = String(bus.route_short_name || "BMTC").split(" ")[0];
        const etaTxt = isPassed ? "Passed" : (bus.eta_minutes != null ? `${bus.eta_minutes}m` : "Live");
        const prefix = isRec ? "★" : "🚌";
        const plateShort = (bus.vehicle_label || shortRoute).slice(-10);
        const dirWord = compassName(bus.bearing);

        const html = `
          <div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-95%);pointer-events:auto;opacity:${isPassed ? 0.85 : 1};">
            <div style="background:${bg};color:#fff;border:2px solid #fff;border-radius:999px;padding:4px 10px;font-size:11px;font-weight:800;white-space:nowrap;display:flex;align-items:center;gap:4px;${ring}">
              <span>${prefix} ${shortRoute} · ${etaTxt}</span>
            </div>
            <div style="width:0;height:0;border-left:5px solid transparent;border-right:5px solid transparent;border-top:7px solid ${bg};margin-top:-1px;"></div>
          </div>
        `;
        const icon = window.L.divIcon({
          html,
          className: "utrs-live-bus-pin",
          iconSize: [0, 0],
          iconAnchor: [0, 0],
        });
        const marker = window.L.marker([bus.lat, bus.lng], {
          icon,
          zIndexOffset: isRec ? 1200 : isPassed ? 400 : 850,
        }).addTo(osmLiveLayerRef.current);

        const statusBadge = isRec
          ? "<span style='color:#059669;font-weight:800'>★ Nearest Bus Coming Your Way</span>"
          : isPassed
            ? "<span style='color:#64748b;font-weight:700'>Already Passed Your Boarding Stop</span>"
            : "<span style='color:#ea580c;font-weight:700'>● Approaching Your Stop</span>";

        marker.bindPopup(`
          <div style="font-family:system-ui,sans-serif;min-width:210px;line-height:1.45">
            <div style="font-weight:800;font-size:13.5px;color:#0f172a;">🚌 Bus ${bus.route_short_name || "BMTC"} · ${plateShort}</div>
            <div style="font-size:11px;margin:3px 0;">${statusBadge}</div>
            ${!isPassed && bus.eta_minutes != null ? `<div style="font-size:12.5px;font-weight:800;color:#059669;">Arriving in ${bus.eta_minutes} min ${bus.stops_away != null ? `(${bus.stops_away} stops away)` : ""}</div>` : ""}
            ${bus.current_stop_name ? `<div style="font-size:11px;color:#334155;">Near: <strong>${bus.current_stop_name}</strong></div>` : ""}
            ${bus.headsign ? `<div style="font-size:11px;color:#475569;">Towards: ${bus.headsign}${dirWord ? ` (${dirWord})` : ""}</div>` : ""}
            <div style="font-size:10px;color:#64748b;margin-top:4px;">Updated ${bus.last_seen_sec_ago ?? 0}s ago ${bus.speed_kmh ? `· ${bus.speed_kmh} km/h` : ""}</div>
          </div>
        `);
      });
    } else if (!useOsm && loaded && mapRef.current && window.google && window.google.maps) {
      const map = mapRef.current;
      window._utrsLiveMarkers = [];

      busesToShow.forEach((bus) => {
        if (bus.lat == null || bus.lng == null) return;
        const isPassed = bus.direction_status === "passed_boarding";
        const isRec = !isPassed && (bus.recommended || (recId && (bus.vehicle_id === recId || bus.vehicle_label === recId)));
        const fill = isRec ? "#059669" : isPassed ? "#64748b" : "#ea580c";
        const shortRoute = String(bus.route_short_name || "BUS").split(" ")[0];
        const etaTxt = isPassed ? "Passed" : (bus.eta_minutes != null ? `${bus.eta_minutes}m` : "Live");
        const pillText = `${isRec ? "★" : "BUS"} ${shortRoute} · ${etaTxt}`;
        const pill = makeBusPillSvgUrl(pillText, fill, "#ffffff");
        const dirWord = compassName(bus.bearing);

        const marker = new window.google.maps.Marker({
          map,
          position: { lat: Number(bus.lat), lng: Number(bus.lng) },
          title: `Bus ${bus.route_short_name || "BMTC"} (${bus.vehicle_label || ""}) • ${etaTxt}`,
          zIndex: isRec ? 1200 : isPassed ? 400 : 850,
          icon: {
            url: pill.url,
            scaledSize: new window.google.maps.Size(pill.width, 34),
            anchor: new window.google.maps.Point(pill.cx, 32),
          },
        });

        const iw = new window.google.maps.InfoWindow({
          content: `
            <div style="color:#0f172a;font-family:system-ui,sans-serif;min-width:210px;line-height:1.45;padding:2px">
              <div style="font-weight:800;font-size:13.5px;">🚌 Bus ${bus.route_short_name || "BMTC"} (${bus.vehicle_label || "Live"})</div>
              <div style="font-size:11px;font-weight:800;color:${fill};margin:3px 0;">
                ${isRec ? "★ Nearest Approaching Bus" : (isPassed ? "Already Passed Boarding Stop" : "Approaching Your Stop")}
              </div>
              ${!isPassed && bus.eta_minutes != null ? `<div style="font-size:12.5px;font-weight:800;color:#059669;">Arriving in ${bus.eta_minutes} min ${bus.stops_away != null ? `(${bus.stops_away} stops away)` : ""}</div>` : ""}
              ${bus.current_stop_name ? `<div style="font-size:11px;color:#334155;">Currently near: <strong>${bus.current_stop_name}</strong></div>` : ""}
              ${bus.headsign ? `<div style="font-size:11px;color:#475569;">Towards: ${bus.headsign}${dirWord ? ` (${dirWord})` : ""}</div>` : ""}
              <div style="font-size:10px;color:#64748b;margin-top:4px;">Updated ${bus.last_seen_sec_ago ?? 0}s ago ${bus.speed_kmh ? `· ${bus.speed_kmh} km/h` : ""}</div>
            </div>
          `,
        });
        marker.addListener("click", () => iw.open(map, marker));
        window._utrsLiveMarkers.push(marker);
      });
    }

    return clearLiveMarkers;
  }, [loaded, useOsm, osmLoaded, mapReady, liveBuses, nearestBus, showLiveBuses, showPassedBuses]);


  // Compute navigation legs
  const navLegs = [];
  if (guide && segments) {
    guide.forEach(step => {
      const segIdx = getSegmentIndexForGuideStep(step, guide, segments);
      if (segIdx !== null) {
        navLegs.push({ step: step.step, segIdx, text: step.text, duration: step.duration, detail: step.detail, icon: step.icon });
      }
    });
  }

  const currentLegIdx = navLegs.findIndex(leg => leg.segIdx === activeSegmentIndex);
  const currentLeg = currentLegIdx !== -1 ? navLegs[currentLegIdx] : null;

  return (
    <div style={{ position: "relative", height: "100%", minHeight: 180, borderRadius: 16, overflow: "hidden", border: `1px solid ${C.border}` }}>
      <div ref={ref} style={{ width: "100%", height: "100%", minHeight: 180 }} />
      {!(useOsm ? osmLoaded : loaded) && (
        <div style={{
          position: "absolute", inset: 0, background: C.surface,
          display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 10,
          zIndex: 999
        }}>
          <div style={{ width: 28, height: 28, borderRadius: "50%", border: `3px solid ${C.accent}`, borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
          <div style={{ fontSize: 12, color: C.muted }}>Loading map…</div>
        </div>
      )}
      {useOsm && (
        <div style={{
          position: "absolute", top: 12, left: 52, background: "rgba(15, 17, 32, 0.85)",
          backdropFilter: "blur(8px)", border: `1px solid ${C.border2}`, borderRadius: 8,
          padding: "5px 10px", fontSize: 10, color: C.muted, fontWeight: 700, zIndex: 1000, pointerEvents: "none"
        }}>
          🗺️ OpenStreetMap Backup
        </div>
      )}

      {src && activeSegmentIndex === null && <div style={{ position: "absolute", bottom: 46, left: 12, background: C.green + "ee", borderRadius: 7, padding: "3px 9px", fontSize: 11, color: "white", fontWeight: 700, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>🟢 {formatPlaceName(src, "Current Origin")}</div>}
      {dst && activeSegmentIndex === null && <div style={{ position: "absolute", bottom: 12, left: 12, background: C.red + "ee", borderRadius: 7, padding: "3px 9px", fontSize: 11, color: "white", fontWeight: 700, maxWidth: 180, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>🔴 {formatPlaceName(dst, "Destination")}</div>}
      {activeMode && activeSegmentIndex === null && <div style={{ position: "absolute", top: 12, right: 12, background: MC[activeMode]?.color + "dd", borderRadius: 8, padding: "4px 10px", fontSize: 11, color: "white", fontWeight: 700 }}>{MC[activeMode]?.short} Route</div>}

      {/* Floating Recenter Map Button */}
      <button
        onClick={handleRecenter}
        title="Recenter to current GPS location"
        style={{
          position: "absolute",
          top: 12,
          right: (activeMode && activeSegmentIndex === null) ? 110 : 12,
          background: "rgba(15, 17, 32, 0.9)",
          backdropFilter: "blur(8px)",
          WebkitBackdropFilter: "blur(8px)",
          border: `1.5px solid ${C.border2}`,
          borderRadius: 10,
          padding: "6px 12px",
          color: currentGpsCoords ? C.accent : "#ffffff",
          fontSize: 12,
          fontWeight: 700,
          cursor: "pointer",
          zIndex: 10,
          display: "flex",
          alignItems: "center",
          gap: 6,
          boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
          transition: "all 0.15s ease"
        }}
        onMouseEnter={e => { e.currentTarget.style.borderColor = C.accent; e.currentTarget.style.transform = "scale(1.04)"; }}
        onMouseLeave={e => { e.currentTarget.style.borderColor = C.border2; e.currentTarget.style.transform = "scale(1)"; }}
      >
        <span style={{ fontSize: 13 }}>🎯</span>
        <span>Recenter</span>
      </button>

      {/* Top-Left Live Bus Summary Pill (Easy at-a-glance guidance) */}
      {activeMode === "bmtc" && activeSegmentIndex === null && liveBuses && liveBuses.length > 0 && (() => {
        const appCount = liveBuses.filter(b => b.direction_status === "approaching" || b.direction_status === "en_route").length;
        const recApproaching = nearestBus && (nearestBus.direction_status === "approaching" || nearestBus.direction_status === "en_route");
        const recRoute = recApproaching ? (nearestBus.matched_plan_route || String(nearestBus.route_short_name || "").split(" ")[0]) : null;
        return (
          <div style={{
            position: "absolute",
            top: 12,
            left: 12,
            maxWidth: 265,
            background: "rgba(15, 23, 42, 0.90)",
            backdropFilter: "blur(10px)",
            WebkitBackdropFilter: "blur(10px)",
            border: `1.5px solid ${recApproaching ? "rgba(16, 185, 129, 0.7)" : "rgba(148, 163, 184, 0.45)"}`,
            borderRadius: 12,
            padding: "7px 11px",
            color: "#ffffff",
            zIndex: 1000,
            boxShadow: "0 4px 16px rgba(0,0,0,0.3)",
            pointerEvents: "none",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 6, fontSize: 11, fontWeight: 800 }}>
              <span style={{
                width: 8, height: 8, borderRadius: "50%",
                background: recApproaching ? "#10b981" : "#f59e0b",
                animation: recApproaching ? "livePulse 1.6s infinite" : "none",
                flexShrink: 0,
              }} />
              {recApproaching ? (
                <span>Next Bus {recRoute} · {nearestBus.eta_minutes != null ? `${nearestBus.eta_minutes} min away` : "Approaching"}</span>
              ) : (
                <span>No bus approaching stop right now</span>
              )}
            </div>
            <div style={{ fontSize: 10, color: "#cbd5e1", marginTop: 2, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {recApproaching
                ? `${nearestBus.vehicle_label || ""}${nearestBus.current_stop_name ? ` · Near ${nearestBus.current_stop_name}` : ""} · Tap pin`
                : `Showing ${appCount} approaching on your corridor`}
            </div>
          </div>
        );
      })()}

      {/* Floating Live BMTC Radar Controls */}
      {liveBuses && liveBuses.length > 0 && (() => {
        const appCount = liveBuses.filter(b => b.direction_status === "approaching" || b.direction_status === "en_route").length;
        const passedCount = liveBuses.filter(b => b.direction_status === "passed_boarding").length;
        return (
          <div style={{
            position: "absolute",
            bottom: 14,
            right: 12,
            display: "flex",
            gap: 6,
            zIndex: 1000,
          }}>
            {showLiveBuses && passedCount > 0 && (
              <button
                onClick={() => setShowPassedBuses(v => !v)}
                title="Show or hide buses that already passed your boarding stop"
                style={{
                  background: showPassedBuses ? "rgba(71, 85, 105, 0.95)" : "rgba(15, 23, 42, 0.85)",
                  backdropFilter: "blur(8px)",
                  border: `1px solid ${showPassedBuses ? "#94a3b8" : C.border2}`,
                  borderRadius: 999,
                  padding: "6px 10px",
                  color: "#e2e8f0",
                  fontSize: 10.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  boxShadow: "0 4px 12px rgba(0,0,0,0.3)",
                }}
              >
                {showPassedBuses ? `Hide Passed (${passedCount})` : `Passed (${passedCount})`}
              </button>
            )}
            <button
              onClick={() => onToggleLiveBuses && onToggleLiveBuses()}
              title="Toggle live approaching BMTC buses on map"
              style={{
                background: showLiveBuses ? "rgba(5, 150, 105, 0.95)" : "rgba(15, 23, 42, 0.9)",
                backdropFilter: "blur(8px)",
                border: `1.5px solid ${showLiveBuses ? "#34d399" : C.border2}`,
                borderRadius: 999,
                padding: "6px 12px",
                color: "#ffffff",
                fontSize: 11.5,
                fontWeight: 800,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                gap: 6,
                boxShadow: "0 4px 16px rgba(0,0,0,0.35)",
              }}
            >
              <span style={{
                width: 8, height: 8, borderRadius: "50%",
                background: showLiveBuses ? "#ffffff" : "#94a3b8",
                animation: showLiveBuses ? "livePulse 1.6s infinite" : "none"
              }} />
              <span>{showLiveBuses ? `Approaching (${appCount})` : `Show Live (${appCount})`}</span>
            </button>
          </div>
        );
      })()}

      {/* Floating Navigation Card Overlay */}
      {activeSegmentIndex !== null && currentLeg && (
        <div style={{
          position: "absolute",
          top: 12,
          left: 12,
          right: 12,
          background: "rgba(15, 17, 32, 0.9)",
          backdropFilter: "blur(12px)",
          WebkitBackdropFilter: "blur(12px)",
          border: `1px solid ${C.border2}`,
          borderRadius: 12,
          padding: "12px 16px",
          display: "flex",
          flexDirection: "column",
          gap: 10,
          zIndex: 10,
          boxShadow: "0 8px 32px rgba(0, 0, 0, 0.4)",
          animation: "fadeIn 0.25s ease-out"
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
            <div>
              <div style={{ fontSize: 10, fontWeight: 700, color: C.accent, letterSpacing: "0.05em" }}>
                NAVIGATION: STEP {currentLegIdx + 1} OF {navLegs.length}
              </div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text, marginTop: 2 }}>
                {currentLeg.text}
              </div>
              <div style={{ fontSize: 11, color: C.accent, marginTop: 4, fontWeight: 600 }}>
                {currentLeg.duration && `${currentLeg.duration}`}
                {currentLeg.detail && ` · ${currentLeg.detail}`}
              </div>
            </div>
            <button
              onClick={() => setActiveSegmentIndex(null)}
              style={{
                background: "rgba(255, 255, 255, 0.05)",
                border: "none",
                borderRadius: "50%",
                width: 24,
                height: 24,
                color: C.muted,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                transition: "all 0.15s"
              }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(255, 255, 255, 0.1)"; e.currentTarget.style.color = "#fff"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(255, 255, 255, 0.05)"; e.currentTarget.style.color = C.muted; }}
            >
              <Ic n="x" s={12} />
            </button>
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={() => {
                if (currentLegIdx > 0) {
                  setActiveSegmentIndex(navLegs[currentLegIdx - 1].segIdx);
                } else {
                  setActiveSegmentIndex(null);
                }
              }}
              style={{
                flex: 1,
                background: "rgba(255, 255, 255, 0.05)",
                border: `1px solid ${C.border2}`,
                borderRadius: 8,
                color: C.text,
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 600,
                cursor: "pointer",
                fontFamily: "inherit",
                transition: "all 0.15s"
              }}
              onMouseEnter={e => e.currentTarget.style.background = "rgba(255, 255, 255, 0.1)"}
              onMouseLeave={e => e.currentTarget.style.background = "rgba(255, 255, 255, 0.05)"}
            >
              Prev Step
            </button>
            <button
              onClick={() => {
                if (currentLegIdx < navLegs.length - 1) {
                  setActiveSegmentIndex(navLegs[currentLegIdx + 1].segIdx);
                } else {
                  setActiveSegmentIndex(null);
                }
              }}
              style={{
                flex: 2,
                background: C.accent,
                border: "none",
                borderRadius: 8,
                color: "#fff",
                padding: "8px 12px",
                fontSize: 12,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit",
                boxShadow: `0 4px 12px ${C.accent}44`,
                transition: "all 0.15s"
              }}
              onMouseEnter={e => e.currentTarget.style.filter = "brightness(1.1)"}
              onMouseLeave={e => e.currentTarget.style.filter = "none"}
            >
              {currentLegIdx < navLegs.length - 1 ? (
                `Next: ${navLegs[currentLegIdx + 1].icon === "walk" ? "Walk" : navLegs[currentLegIdx + 1].icon.toUpperCase()}`
              ) : "Finish Navigation"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   AUTOCOMPLETE INPUT
───────────────────────────────────────────────────────────── */
function StopInput({ value, onChange, placeholder, dot, options, showGps }) {
  const [open, setOpen] = useState(false);
  const [locLoading, setLocLoading] = useState(false);
  const [googlePredictions, setGooglePredictions] = useState([]);
  const [osmPredictions, setOsmPredictions] = useState([]);
  const [useOsm, setUseOsm] = useState(() => {
    if (localStorage.getItem("force_osm") === "true") return true;
    if (localStorage.getItem("force_osm") === "false") return false;
    return !!window._osmActive || !window.google;
  });
  const serviceRef = useRef(null);

  useEffect(() => {
    const handleFallback = () => {
      setUseOsm(true);
    };
    window.addEventListener("osm_fallback", handleFallback);
    return () => window.removeEventListener("osm_fallback", handleFallback);
  }, []);

  useEffect(() => {
    if (window.google && !serviceRef.current) {
      serviceRef.current = new window.google.maps.places.AutocompleteService();
    }
  }, [window.google]);

  useEffect(() => {
    if (!value || value.trim().length < 2) {
      setGooglePredictions([]);
      setOsmPredictions([]);
      return;
    }

    // Skip predictions if input is already coordinates or formatted coordinates
    const hasCoords = /\(\s*-?\d+\.\d+\s*,\s*-?\d+\.\d+\s*\)/.test(value) || /^\s*-?\d+\.?\d*\s*,\s*-?\d+\.?\d*\s*$/.test(value);
    if (hasCoords) {
      setGooglePredictions([]);
      setOsmPredictions([]);
      return;
    }

    const delayDebounce = setTimeout(() => {
      if (useOsm) {
        // Fetch suggestions from Photon API (focusing on Bengaluru location)
        fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(value)}&lat=12.9716&lon=77.5946&limit=5`)
          .then(res => res.json())
          .then(data => {
            if (data && data.features) {
              const predictions = data.features.map(f => {
                const name = f.properties.name || "";
                const city = f.properties.city || f.properties.town || f.properties.county || "";
                const description = city ? `${name}, ${city}` : name;
                return {
                  place_id: f.properties.osm_id || Math.random().toString(),
                  description,
                  structured_formatting: {
                    main_text: name,
                    secondary_text: city || "Bengaluru, Karnataka"
                  },
                  coordinates: {
                    lat: f.geometry.coordinates[1],
                    lng: f.geometry.coordinates[0]
                  }
                };
              });
              setOsmPredictions(predictions);
            } else {
              setOsmPredictions([]);
            }
          })
          .catch(err => {
            console.error("Photon API suggestions error:", err);
            setOsmPredictions([]);
          });
      } else {
        if (window.google && !serviceRef.current) {
          serviceRef.current = new window.google.maps.places.AutocompleteService();
        }

        if (!serviceRef.current) return;

        serviceRef.current.getPlacePredictions({
          input: value,
          locationBias: {
            radius: 25000,
            center: { lat: 12.9716, lng: 77.5946 }
          },
          componentRestrictions: { country: "in" }
        }, (predictions, status) => {
          if (window.google && status === window.google.maps.places.PlacesServiceStatus.OK && predictions) {
            setGooglePredictions(predictions.slice(0, 5));
          } else {
            setGooglePredictions([]);
            if (status === "REQUEST_DENIED" || status === "OVER_QUERY_LIMIT") {
              console.warn("Google places predictions failed: " + status + ". Triggering OSM fallback.");
              window._osmActive = true;
              window.dispatchEvent(new Event("osm_fallback"));
            }
          }
        });
      }
    }, 300);

    return () => clearTimeout(delayDebounce);
  }, [value, useOsm]);

  const handleGps = () => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser");
      return;
    }
    setLocLoading(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocLoading(false);
        const { latitude, longitude } = position.coords;
        onChange(`${latitude.toFixed(6)}, ${longitude.toFixed(6)}`);
      },
      (error) => {
        setLocLoading(false);
        if (error.code === error.PERMISSION_DENIED) {
          alert("Location access was denied. Please enable location permissions in your browser or device settings to use your current location.");
        } else if (error.code === error.POSITION_UNAVAILABLE) {
          alert("Location information is unavailable. Please check that your device GPS / location services are turned on.");
        } else if (error.code === error.TIMEOUT) {
          alert("Location request timed out. Please check your network and GPS connection, then try again.");
        } else {
          alert(`Location failed: ${error.message}. Please verify your device location settings.`);
        }
      }
    );
  };

  const handleSelectGooglePlace = (p) => {
    setOpen(false);
    setLocLoading(true);
    if (!window.google) {
      setLocLoading(false);
      alert("Google Maps is loading. Please try again in a moment.");
      return;
    }

    // Try PlacesService.getDetails first since Places API is already verified to be enabled
    try {
      const dummyDiv = document.createElement("div");
      const service = new window.google.maps.places.PlacesService(dummyDiv);
      service.getDetails({
        placeId: p.place_id,
        fields: ["geometry", "name"]
      }, (place, status) => {
        if (status === window.google.maps.places.PlacesServiceStatus.OK && place && place.geometry && place.geometry.location) {
          setLocLoading(false);
          const loc = place.geometry.location;
          const lat = loc.lat().toFixed(6);
          const lng = loc.lng().toFixed(6);
          const placeName = p.structured_formatting.main_text || place.name || p.description;
          onChange(`${placeName} (${lat}, ${lng})`);
        } else {
          console.warn("Google PlacesService.getDetails failed:", status, ". Trying Geocoder.");
          fallbackToGeocoder(p, status);
        }
      });
    } catch (err) {
      console.error("PlacesService initialization failed, trying Geocoder:", err);
      fallbackToGeocoder(p, "SERVICE_INIT_ERROR");
    }
  };

  const fallbackToGeocoder = (p, originalDetailsStatus) => {
    const geocoder = new window.google.maps.Geocoder();
    geocoder.geocode({ placeId: p.place_id }, (results, status) => {
      if (status === "OK" && results && results[0]) {
        setLocLoading(false);
        const loc = results[0].geometry.location;
        const lat = loc.lat().toFixed(6);
        const lng = loc.lng().toFixed(6);
        const placeName = p.structured_formatting.main_text || p.description;
        onChange(`${placeName} (${lat}, ${lng})`);
      } else {
        console.warn("Google Maps geocode by placeId failed:", status);
        geocoder.geocode({ address: p.description }, (results2, status2) => {
          if (status2 === "OK" && results2 && results2[0]) {
            setLocLoading(false);
            const loc2 = results2[0].geometry.location;
            const lat = loc2.lat().toFixed(6);
            const lng = loc2.lng().toFixed(6);
            const placeName = p.structured_formatting.main_text || p.description;
            onChange(`${placeName} (${lat}, ${lng})`);
          } else {
            console.warn("Google Maps geocode by address fallback failed:", status2);
            fallbackToOsm(p, originalDetailsStatus, status, status2);
          }
        });
      }
    });
  };

  const fallbackToOsm = (p, placeDetailsStatus, placeIdStatus, addressStatus) => {
    const buildOsmQueries = (desc) => {
      const qs = [desc];
      const parts = desc.split(",").map(p => p.trim()).filter(Boolean);
      if (parts.length > 2) {
        qs.push(`${parts[0]}, ${parts[1]}`);
        qs.push(parts[0]);
        // Try stripping layout suffixes or factory suffixes
        const cleanFirst = parts[0].split("-")[0].trim();
        if (cleanFirst !== parts[0]) {
          qs.push(cleanFirst);
          qs.push(`${cleanFirst}, Bengaluru`);
        }
      } else if (parts.length > 1) {
        qs.push(parts[0]);
      }

      const cleanParts = parts.map(p => p.replace(/\b(opp|opposite|near|behind|beside|next to)\b.*$/i, "").trim()).filter(Boolean);
      if (cleanParts.length > 0 && cleanParts[0] !== parts[0]) {
        qs.push(cleanParts[0]);
        if (cleanParts.length > 1) {
          qs.push(`${cleanParts[0]}, ${cleanParts[1]}`);
        }
      }
      return [...new Set(qs)];
    };

    const queriesToTry = buildOsmQueries(p.description);

    const tryGeocode = (index) => {
      if (index >= queriesToTry.length) {
        setLocLoading(false);
        alert(`Could not resolve coordinates for "${p.description}".\n\nGoogle API Errors:\n- PlacesService: ${placeDetailsStatus}\n- Geocoder (Place ID): ${placeIdStatus}\n- Geocoder (Address): ${addressStatus}\n\nOSM Fallback: Tried ${queriesToTry.length} address variants, but no matches were found.`);
        return;
      }
      const query = queriesToTry[index];
      fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(query)}&lat=12.9716&lon=77.5946&limit=1`)
        .then(res => res.json())
        .then(data => {
          if (data && data.features && data.features.length > 0) {
            setLocLoading(false);
            const feat = data.features[0];
            const lat = feat.geometry.coordinates[1].toFixed(6);
            const lng = feat.geometry.coordinates[0].toFixed(6);
            const placeName = p.structured_formatting.main_text || p.description;
            onChange(`${placeName} (${lat}, ${lng})`);
          } else {
            tryGeocode(index + 1);
          }
        })
        .catch(err => {
          console.error(`Photon geocoding error for "${query}":`, err);
          tryGeocode(index + 1);
        });
    };

    tryGeocode(0);
  };

  const handleSelectOsmPlace = (p) => {
    setOpen(false);
    const lat = p.coordinates.lat.toFixed(6);
    const lng = p.coordinates.lng.toFixed(6);
    const placeName = p.structured_formatting.main_text;
    onChange(`${placeName} (${lat}, ${lng})`);
  };

  const localFiltered = (options || []).filter(s =>
    s.toLowerCase().includes(value.toLowerCase()) && s !== value
  ).slice(0, 5);

  const hasAnyDropdownData = localFiltered.length > 0 || (useOsm ? osmPredictions.length > 0 : googlePredictions.length > 0);

  return (
    <div style={{ position: "relative", flex: 1 }}>
      <div style={{ position: "absolute", left: 12, top: "50%", transform: "translateY(-50%)", zIndex: 2 }}>
        <div style={{ width: 10, height: 10, borderRadius: "50%", background: dot, border: `2px solid ${dot}88` }} />
      </div>

      <input value={value}
        onChange={e => { onChange(e.target.value); setOpen(true); }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 200)}
        placeholder={placeholder}
        style={{
          width: "100%",
          boxSizing: "border-box",
          background: C.surface,
          border: `1.5px solid ${C.border2}`,
          borderRadius: 12,
          color: C.text,
          padding: `13px ${showGps ? '36px' : '14px'} 13px 34px`,
          fontSize: 14,
          outline: "none",
          fontFamily: "inherit"
        }}
      />

      {showGps && (
        <button
          onClick={handleGps}
          disabled={locLoading}
          style={{
            position: "absolute",
            right: 12,
            top: "50%",
            transform: "translateY(-50%)",
            background: "none",
            border: "none",
            cursor: "pointer",
            padding: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 2
          }}
          title="Use current location"
        >
          {locLoading ? (
            <span style={{
              display: "inline-block",
              width: 14,
              height: 14,
              border: `2px solid ${C.accent}`,
              borderTopColor: "transparent",
              borderRadius: "50%",
              animation: "spin 1s linear infinite"
            }} />
          ) : (
            <Ic n="gps" s={15} c={C.muted} />
          )}
        </button>
      )}

      {open && hasAnyDropdownData && (
        <div style={{
          position: "absolute",
          top: "calc(100% + 4px)",
          left: 0,
          right: 0,
          minWidth: "100%",
          width: "100%",
          boxSizing: "border-box",
          background: C.card,
          border: `1px solid ${C.border2}`,
          borderRadius: 12,
          zIndex: 500,
          maxHeight: 280,
          overflowY: "auto",
          boxShadow: "0 16px 48px #00000090"
        }}>
          {localFiltered.length > 0 && (
            <div>
              <div style={{
                padding: "8px 12px 4px",
                fontSize: 10,
                color: C.accent,
                fontWeight: 800,
                textTransform: "uppercase",
                letterSpacing: "0.05em",
                borderBottom: `1px solid ${C.border}`
              }}>Transit Stops</div>
              {localFiltered.map(s => {
                const isMetro = s.toLowerCase().includes("metro") || s.toLowerCase().includes("station");
                return (
                  <div key={s} onMouseDown={() => { onChange(s); setOpen(false); }}
                    style={{
                      padding: "10px 14px",
                      cursor: "pointer",
                      fontSize: 13,
                      color: C.text,
                      display: "flex",
                      alignItems: "center",
                      gap: 8,
                      borderBottom: `1px solid ${C.border}`
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = C.surface}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <Ic n={isMetro ? "metro" : "bus"} s={12} c={isMetro ? C.metro : C.accent} />
                    {s}
                  </div>
                );
              })}
            </div>
          )}

          {useOsm ? (
            osmPredictions.length > 0 && (
              <div>
                <div style={{
                  padding: "8px 12px 4px",
                  fontSize: 10,
                  color: C.muted,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  borderTop: localFiltered.length > 0 ? `1px solid ${C.border}` : "none",
                  borderBottom: `1px solid ${C.border}`
                }}>OpenStreetMap Places</div>
                {osmPredictions.map(p => (
                  <div key={p.place_id} onMouseDown={() => handleSelectOsmPlace(p)}
                    style={{
                      padding: "10px 14px",
                      cursor: "pointer",
                      fontSize: 13,
                      color: C.text,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      borderBottom: `1px solid ${C.border}`
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = C.surface}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <div style={{ marginTop: 2 }}>
                      <Ic n="mappin" s={12} c={C.muted} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{p.structured_formatting.main_text}</div>
                      <div style={{ fontSize: 11, color: C.muted }}>{p.structured_formatting.secondary_text}</div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            googlePredictions.length > 0 && (
              <div>
                <div style={{
                  padding: "8px 12px 4px",
                  fontSize: 10,
                  color: C.muted,
                  fontWeight: 800,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                  borderTop: localFiltered.length > 0 ? `1px solid ${C.border}` : "none",
                  borderBottom: `1px solid ${C.border}`
                }}>Google Maps Places</div>
                {googlePredictions.map(p => (
                  <div key={p.place_id} onMouseDown={() => handleSelectGooglePlace(p)}
                    style={{
                      padding: "10px 14px",
                      cursor: "pointer",
                      fontSize: 13,
                      color: C.text,
                      display: "flex",
                      alignItems: "flex-start",
                      gap: 8,
                      borderBottom: `1px solid ${C.border}`
                    }}
                    onMouseEnter={e => e.currentTarget.style.background = C.surface}
                    onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                  >
                    <div style={{ marginTop: 2 }}>
                      <Ic n="mappin" s={12} c={C.muted} />
                    </div>
                    <div>
                      <div style={{ fontWeight: 600, fontSize: 12.5 }}>{p.structured_formatting.main_text}</div>
                      <div style={{ fontSize: 11, color: C.muted }}>{p.structured_formatting.secondary_text}</div>
                    </div>
                  </div>
                ))}
              </div>
            )
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STOP TIMELINE
───────────────────────────────────────────────────────────── */
function StopTimeline({ stops, color }) {
  const [expanded, setExpanded] = useState(false);
  if (!stops || stops.length === 0) return null;
  const show = !expanded && stops.length > 5 ? [stops[0], null, stops[stops.length - 1]] : stops;
  return (
    <div style={{ paddingLeft: 2 }}>
      {show.map((stop, i) => {
        if (stop === null) return (
          <div key="mid" style={{ display: "flex", gap: 12, alignItems: "center", padding: "4px 0", position: "relative" }}>
            <div style={{ width: 20, display: "flex", justifyContent: "center", position: "relative", alignSelf: "stretch" }}>
              <div style={{ position: "absolute", top: 0, bottom: 0, width: 1.5, background: color + "30" }} />
              <div style={{ width: 6, height: 6, borderRadius: "50%", background: color + "50", zIndex: 2, alignSelf: "center" }} />
            </div>
            <button onClick={() => setExpanded(true)} style={{ background: C.card, border: `1px solid ${color}44`, borderRadius: 6, color, fontSize: 11, fontWeight: 700, padding: "3px 10px", cursor: "pointer", fontFamily: "inherit", zIndex: 2 }}>
              +{stops.length - 2} intermediate stops
            </button>
          </div>
        );
        const isFirst = i === 0;
        const isLast = i === show.length - 1;
        return (
          <div key={`${stop}-${i}`} style={{ display: "flex", gap: 12, position: "relative" }}>
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 20, position: "relative", flexShrink: 0 }}>
              <div style={{
                width: isFirst || isLast ? 10 : 6,
                height: isFirst || isLast ? 10 : 6,
                borderRadius: "50%",
                background: isFirst ? C.green : isLast ? C.red : color,
                boxShadow: isFirst || isLast ? `0 0 0 3px ${isFirst ? C.green : C.red}22` : "none",
                zIndex: 2,
                marginTop: 4
              }} />
              {!isLast && <div style={{ position: "absolute", top: 10, bottom: 0, width: 1.5, background: color + "30", zIndex: 1 }} />}
            </div>
            <div style={{ flex: 1, paddingBottom: isLast ? 0 : 8 }}>
              <div style={{ fontSize: isFirst || isLast ? 13 : 11.5, fontWeight: isFirst || isLast ? 700 : 400, color: isFirst || isLast ? C.text : C.muted }}>{stop}</div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   FARE CALCULATOR MODAL
───────────────────────────────────────────────────────────── */
function FareCalculatorModal({ results, src, dst, stops, onClose, triggerSearch, loading, isMobile = false }) {
  const [localSrc, setLocalSrc] = useState(src || "");
  const [localDst, setLocalDst] = useState(dst || "");

  const handleCalculate = () => {
    if (!localSrc.trim() || !localDst.trim()) return;
    triggerSearch(localSrc, localDst);
  };

  const getModeMeta = (m) => {
    switch(m) {
      case "bmtc": return { label: "BMTC Bus", tag: "PUBLIC TRANSIT", icon: "🚍", color: "#f59e0b", grad: "linear-gradient(135deg, #f59e0b, #d97706)" };
      case "metro": return { label: "Namma Metro", tag: "RAPID TRANSIT", icon: "🚇", color: "#06b6d4", grad: "linear-gradient(135deg, #06b6d4, #0891b2)" };
      case "multimodal": return { label: "Multimodal Connection", tag: "SMART TRANSIT", icon: "🔀", color: "#8b5cf6", grad: "linear-gradient(135deg, #8b5cf6, #7c3aed)" };
      case "cab": return { label: "Cab / Auto Ride", tag: "ON-DEMAND RIDE", icon: "🚖", color: "#10b981", grad: "linear-gradient(135deg, #10b981, #059669)" };
      case "car": return { label: "Own Personal Vehicle", tag: "PERSONAL DRIVE", icon: "🚗", color: "#6366f1", grad: "linear-gradient(135deg, #6366f1, #4f46e5)" };
      default: return { label: m, tag: "COMMUTE", icon: "📍", color: "#ec4899", grad: "linear-gradient(135deg, #ec4899, #db2777)" };
    }
  };

  const renderModeFare = (mode, data) => {
    const meta = getModeMeta(mode);
    if (!data || !data.available) {
      return (
        <div style={{
          background: "rgba(255, 255, 255, 0.01)",
          border: "1px dashed rgba(255,255,255,0.06)",
          borderRadius: 16,
          padding: "16px 20px",
          color: C.muted,
          fontSize: 13,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          marginBottom: 12,
          opacity: 0.65
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ fontSize: 18 }}>{meta.icon}</span>
            <div>
              <span style={{ fontWeight: 800, color: C.text, fontSize: 13.5 }}>{meta.label}</span>
              <div style={{ fontSize: 9.5, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", marginTop: 2 }}>{meta.tag}</div>
            </div>
          </div>
          <span style={{ fontSize: 11, fontStyle: "italic", fontWeight: 600 }}>Not available / No route found</span>
        </div>
      );
    }

    return (
      <div style={{
        background: `${meta.color}05`,
        border: `1.5px solid ${meta.color}22`,
        borderRadius: 18,
        padding: 20,
        marginBottom: 14,
        boxShadow: `0 4px 20px ${meta.color}03`,
        position: "relative",
        overflow: "hidden"
      }}>
        <div style={{ position: "absolute", top: -30, right: -30, width: 90, height: 90, background: meta.color, opacity: 0.05, filter: "blur(30px)", borderRadius: "50%" }}></div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 12 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: meta.grad,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 18,
              boxShadow: `0 4px 12px ${meta.color}44`,
              color: "#fff"
            }}>
              {meta.icon}
            </div>
            <div>
              <span style={{ fontSize: 10, fontWeight: 800, color: meta.color, letterSpacing: "0.08em" }}>{meta.tag}</span>
              <h3 style={{ fontSize: 15, fontWeight: 900, color: C.text, margin: "2px 0 0 0" }}>{meta.label}</h3>
            </div>
          </div>
          <div style={{
            background: meta.grad,
            color: "#fff",
            padding: "6px 14px",
            borderRadius: 10,
            fontWeight: 900,
            fontSize: 14,
            boxShadow: `0 4px 10px ${meta.color}25`
          }}>
            {typeof data.cost === "string" || isNaN(data.cost) ? data.cost : `₹${data.cost}`}
          </div>
        </div>

        <div style={{ display: "flex", gap: 14, fontSize: 11.5, color: C.muted, marginBottom: 14, background: "rgba(255,255,255,0.02)", padding: "6px 12px", borderRadius: 8, width: "fit-content" }}>
          <span>⏱️ {data.time} min</span>
          <span style={{ opacity: 0.2 }}>|</span>
          <span>📏 {data.distance} km</span>
          {data.co2_kg !== undefined && (
            <>
              <span style={{ opacity: 0.2 }}>|</span>
              <span>🌱 {data.co2_kg} kg CO₂</span>
            </>
          )}
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {data.segments && data.segments.map((seg, sIdx) => {
            const hasStops = seg.stops && seg.stops.length > 0;
            return (
              <div key={sIdx} style={{ borderTop: "1px solid rgba(255,255,255,0.04)", paddingTop: 8, fontSize: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 5 }}>
                  <div style={{ fontWeight: 800, color: C.text, display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ color: meta.color }}>{seg.type === "walk" ? "🚶" : seg.type === "metro" ? "🚇" : "🚍"}</span>
                    <span>{seg.type === "walk" ? "Walk" : seg.route || "Transit Leg"}</span>
                  </div>
                  {seg.fare !== undefined && (
                    <div style={{ fontSize: 11, color: meta.color, fontWeight: 800 }}>₹{seg.fare}</div>
                  )}
                </div>
                <div style={{ color: C.muted, paddingLeft: 12, borderLeft: `2.5px solid ${meta.color}25`, display: "flex", flexDirection: "column", gap: 3.5 }}>
                  <div><span style={{ fontSize: 10, fontWeight: 800, color: C.muted }}>BOARD:</span> {formatPlaceName(seg.from, "Origin")}</div>
                  {hasStops && (
                    <div style={{ margin: "4px 0" }}>
                      <span style={{ fontSize: 10, fontWeight: 800, color: meta.color }}>STATIONS / STOPS ({seg.stops.length}):</span>
                      <div style={{ display: "flex", gap: 6, overflowX: "auto", padding: "4px 0", width: "100%", scrollbarWidth: "none" }}>
                        {seg.stops.map((stop, stIdx) => (
                          <span key={stIdx} style={{
                            background: `${meta.color}10`,
                            border: `1px solid ${meta.color}18`,
                            color: C.text,
                            padding: "3px 8px",
                            borderRadius: 6,
                            fontSize: 10,
                            whiteSpace: "nowrap",
                            fontWeight: 600
                          }}>
                            {stop}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                  <div><span style={{ fontSize: 10, fontWeight: 800, color: C.muted }}>ALIGHT:</span> {formatPlaceName(seg.to, "Destination")}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999,
      padding: isMobile ? 10 : 20,
      boxSizing: "border-box"
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: isMobile ? 20 : 24,
        width: isMobile ? "100%" : 660,
        maxWidth: 660,
        maxHeight: isMobile ? "90vh" : "85vh",
        padding: isMobile ? "18px 14px" : 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 18,
        boxSizing: "border-box"
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: isMobile ? 16 : 18, fontWeight: 900, color: C.text, margin: 0 }}>Multi-Modal Fare & Stops Calculator</h2>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Calculate detailed stop-by-stop fares and station lists side-by-side</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        <div style={{ background: C.bg, border: `1px solid ${C.border2}`, borderRadius: 14, padding: isMobile ? 12 : 14, display: "flex", flexDirection: isMobile ? "column" : "row", gap: 12, alignItems: isMobile ? "stretch" : "flex-end", position: "relative", zIndex: 10 }}>
          <div style={{ flex: 1, position: "relative" }}>
            <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>From</label>
            <StopInput
              value={localSrc}
              onChange={setLocalSrc}
              placeholder="Boarding stop or area..."
              dot={C.green}
              options={stops?.all || []}
              showGps={true}
            />
          </div>
          <div style={{ flex: 1, position: "relative" }}>
            <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>To</label>
            <StopInput
              value={localDst}
              onChange={setLocalDst}
              placeholder="Alighting stop or area..."
              dot={C.red}
              options={stops?.all || []}
            />
          </div>
          <button onClick={handleCalculate} disabled={loading} style={{ background: C.accent, color: "#fff", border: "none", borderRadius: 10, padding: "9px 18px", fontWeight: 700, fontSize: 13, cursor: "pointer", fontFamily: "inherit", height: 38 }}>
            {loading ? "Calculating..." : "Calculate"}
          </button>
        </div>

        <div style={{ flex: 1, overflowY: "auto", paddingRight: 4 }}>
          {loading ? (
            <div style={{ textAlign: "center", padding: "40px 0" }}>
              <div style={{ width: 36, height: 36, border: `3px solid ${C.accent}20`, borderTop: `3px solid ${C.accent}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }}></div>
              <div style={{ color: C.muted, fontSize: 12, fontWeight: 600 }}>Calculating fares and intermediate stops...</div>
            </div>
          ) : results ? (
            <div>
              {renderModeFare("bmtc", results.bmtc)}
              {renderModeFare("metro", results.metro)}
              {renderModeFare("multimodal", results.multimodal)}
              {renderModeFare("cab", results.cab)}
              {renderModeFare("car", results.car)}
            </div>
          ) : (
            <div style={{ textAlign: "center", padding: "40px 0", color: C.muted }}>
              <div style={{ fontSize: 32, marginBottom: 8 }}>🎫</div>
              <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>No route calculated yet</div>
              <div style={{ fontSize: 11, marginTop: 2 }}>Enter a boarding and alighting location to compute step-by-step fares.</div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}



/* ─────────────────────────────────────────────────────────────
   STOPS & STATIONS EXPLORER MODAL
───────────────────────────────────────────────────────────── */
function StopsInfoModal({ stops, onClose, isMobile = false }) {
  const [searchValue, setSearchValue] = useState("");
  const [nearbyStops, setNearbyStops] = useState([]);
  const [loadingNearby, setLoadingNearby] = useState(false);
  const [selectedStop, setSelectedStop] = useState(null);
  const [loadingStopDetails, setLoadingStopDetails] = useState(false);
  const [stopDetails, setStopDetails] = useState(null);
  const [activeFilter, setActiveFilter] = useState("all");

  const fetchNearbyStops = async (lat, lng, filterType = "all") => {
    setLoadingNearby(true);
    setNearbyStops([]);
    setSelectedStop(null);
    setStopDetails(null);
    try {
      const res = await fetch(`${API_BASE}/api/stops/nearby?lat=${lat}&lng=${lng}&radius_m=1200&limit=30`);
      const data = await res.json();
      let stopsList = data.stops || [];
      if (filterType === "bmtc") {
        stopsList = stopsList.filter(s => s.type === "bmtc");
      } else if (filterType === "metro") {
        stopsList = stopsList.filter(s => s.type === "metro");
      }
      setNearbyStops(stopsList);
    } catch (err) {
      console.error("Error fetching nearby stops:", err);
    } finally {
      setLoadingNearby(false);
    }
  };

  useEffect(() => {
    if (searchValue) {
      const match = searchValue.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
      if (match) {
        const lat = parseFloat(match[1]);
        const lng = parseFloat(match[2]);
        fetchNearbyStops(lat, lng, activeFilter);
      }
    }
  }, [searchValue, activeFilter]);

  const handleQuickAction = (type) => {
    if (!navigator.geolocation) {
      alert("Geolocation is not supported by your browser.");
      return;
    }
    setLoadingNearby(true);
    setActiveFilter(type);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        fetchNearbyStops(pos.coords.latitude, pos.coords.longitude, type);
      },
      (err) => {
        alert("Failed to get current location. Please verify device location permissions.");
        setLoadingNearby(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSelectStop = async (stop) => {
    setSelectedStop(stop);
    setLoadingStopDetails(true);
    setStopDetails(null);
    try {
      if (stop.type === "metro") {
        const res = await fetch(`${API_BASE}/api/metro/line-info?station=${encodeURIComponent(stop.name)}`);
        const data = await res.json();
        setStopDetails({ type: "metro", info: data });
      } else {
        const res = await fetch(`${API_BASE}/api/bmtc/stop-arrivals?stop=${encodeURIComponent(stop.name)}`);
        const data = await res.json();
        setStopDetails({ type: "bmtc", info: data });
      }
    } catch (err) {
      console.error("Error fetching stop details:", err);
    } finally {
      setLoadingStopDetails(false);
    }
  };

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999,
      padding: isMobile ? 10 : 20,
      boxSizing: "border-box"
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: isMobile ? 20 : 24,
        width: isMobile ? "100%" : 780,
        maxWidth: 780,
        height: isMobile ? "90vh" : "80vh",
        padding: isMobile ? "18px 14px" : 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 16,
        boxSizing: "border-box"
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: C.text, margin: 0 }}>Stops & Stations Explorer</h2>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Discover nearby bus stops, metro routes, and bus schedules at any location</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        <div style={{ background: C.bg, border: `1px solid ${C.border2}`, borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ display: "flex", gap: 10, alignItems: "flex-end", position: "relative", zIndex: 10 }}>
            <div style={{ flex: 1, position: "relative" }}>
              <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>Enter Custom Location</label>
              <StopInput
                value={searchValue}
                onChange={setSearchValue}
                placeholder="Search an address, cafe, or landmark..."
                dot={C.accent}
                options={stops?.all || []}
              />
            </div>
          </div>

          <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
            <span style={{ fontSize: 11.5, fontWeight: 700, color: C.muted }}>Quick Finder:</span>
            <button onClick={() => handleQuickAction("bmtc")} style={{ background: "linear-gradient(135deg, #f59e0b18, #f59e0b0c)", border: "1.5px solid #f59e0b44", color: "#f59e0b", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontFamily: "inherit" }}>
              🚍 Bus Stops Near Me
            </button>
            <button onClick={() => handleQuickAction("metro")} style={{ background: "linear-gradient(135deg, #06b6d418, #06b6d40c)", border: "1.5px solid #06b6d444", color: "#06b6d4", borderRadius: 10, padding: "8px 16px", fontSize: 12, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontFamily: "inherit" }}>
              🚇 Metro Stations Near Me
            </button>
          </div>
        </div>

        <div style={{ flex: 1, display: "grid", gridTemplateColumns: "1fr 1.2fr", gap: 16, minHeight: 0 }}>
          
          <div style={{ display: "flex", flexDirection: "column", borderRight: `1px solid ${C.border2}`, paddingRight: 16, minHeight: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 10, letterSpacing: "0.05em" }}>
              {loadingNearby ? "Searching..." : `Stops & Stations found (${nearbyStops.length})`}
            </div>
            
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
              {loadingNearby ? (
                <div style={{ textAlign: "center", padding: "40px 0" }}>
                  <div style={{ width: 28, height: 28, border: `2.5px solid ${C.accent}20`, borderTop: `2.5px solid ${C.accent}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 10px" }}></div>
                  <div style={{ color: C.muted, fontSize: 11.5 }}>Locating nearest transit points...</div>
                </div>
              ) : nearbyStops.length > 0 ? (
                nearbyStops.map((stop, sIdx) => {
                  const color = stop.type === "metro" ? "#06b6d4" : "#f59e0b";
                  const isSelected = selectedStop && selectedStop.name === stop.name;
                  return (
                    <button
                      key={sIdx}
                      onClick={() => handleSelectStop(stop)}
                      style={{
                        textAlign: "left",
                        background: isSelected ? color + "12" : "rgba(255, 255, 255, 0.02)",
                        border: `1.5px solid ${isSelected ? color : "rgba(255, 255, 255, 0.05)"}`,
                        borderRadius: 12,
                        padding: "12px 14px",
                        cursor: "pointer",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        transition: "all 0.2s"
                      }}
                    >
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <span style={{ fontSize: 16 }}>{stop.type === "metro" ? "🚇" : "🚍"}</span>
                        <div>
                          <div style={{ fontWeight: 800, color: C.text, fontSize: 13 }}>{stop.name}</div>
                          <div style={{ fontSize: 9.5, fontWeight: 700, color: color, textTransform: "uppercase", marginTop: 2 }}>
                            {stop.type === "metro" ? `${stop.line || "Metro Line"}` : "BMTC Stop"}
                          </div>
                        </div>
                      </div>
                      <span style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}>{stop.distance_m}m</span>
                    </button>
                  );
                })
              ) : (
                <div style={{ textAlign: "center", padding: "40px 10px", color: C.muted, fontSize: 12 }}>
                  <div style={{ fontSize: 28, marginBottom: 8 }}>📍</div>
                  <div>No stops loaded. Use search or quick action to find stops.</div>
                </div>
              )}
            </div>
          </div>

          <div style={{ overflowY: "auto", minHeight: 0, paddingRight: 4 }}>
            {loadingStopDetails ? (
              <div style={{ textAlign: "center", padding: "60px 0" }}>
                <div style={{ width: 32, height: 32, border: `2.5px solid ${C.accent}20`, borderTop: `2.5px solid ${C.accent}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }}></div>
                <div style={{ color: C.muted, fontSize: 12 }}>Fetching schedule & lines...</div>
              </div>
            ) : stopDetails ? (
              stopDetails.type === "metro" ? (
                <div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #06b6d4, #0891b2)", display: "flex", alignItems: "center", fontSize: 18, color: "#fff", justifyContent: "center" }}>🚇</div>
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 900, color: C.text, margin: 0 }}>{selectedStop.name}</h3>
                      <span style={{ fontSize: 10, fontWeight: 800, color: "#06b6d4", letterSpacing: "0.05em", textTransform: "uppercase" }}>Metro Station Route Lines</span>
                    </div>
                  </div>

                  {stopDetails.info.lines && stopDetails.info.lines.length > 0 ? (
                    stopDetails.info.lines.map((lineData, lIdx) => {
                      const lineColor = lineData.line.toLowerCase().includes("purple") ? "#800080" : lineData.line.toLowerCase().includes("green") ? "#008000" : C.accent;
                      return (
                        <div key={lIdx} style={{ background: "rgba(255, 255, 255, 0.02)", border: `1px solid ${lineColor}33`, borderRadius: 16, padding: 16, marginBottom: 14 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                            <span style={{ width: 10, height: 10, background: lineColor, borderRadius: "50%" }}></span>
                            <span style={{ fontWeight: 800, fontSize: 13.5, color: "#fff" }}>{lineData.line}</span>
                          </div>
                          
                          <div style={{ fontSize: 11, color: C.muted, borderLeft: `2.5px solid ${lineColor}44`, paddingLeft: 12, display: "flex", flexDirection: "column", gap: 8 }}>
                            {lineData.stations.map((stName, stIdx) => {
                              const isCurrent = stName.toLowerCase() === selectedStop.name.toLowerCase();
                              return (
                                <div key={stIdx} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                                  <span style={{
                                    width: 12, height: 12, borderRadius: "50%",
                                    background: isCurrent ? lineColor : "rgba(255,255,255,0.1)",
                                    border: `2px solid ${isCurrent ? "#fff" : "rgba(255,255,255,0.2)"}`,
                                    display: "inline-block"
                                  }}></span>
                                  <span style={{ fontWeight: isCurrent ? 800 : 500, color: isCurrent ? C.text : C.muted }}>
                                    {stName} {isCurrent && "📍 (You are here)"}
                                  </span>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      );
                    })
                  ) : (
                    <div style={{ color: C.muted, fontSize: 12 }}>No line coordinates found for this station.</div>
                  )}
                </div>
              ) : (
                <div>
                  <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 16 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: "linear-gradient(135deg, #f59e0b, #d97706)", display: "flex", alignItems: "center", fontSize: 18, color: "#fff", justifyContent: "center" }}>🚍</div>
                    <div>
                      <h3 style={{ fontSize: 16, fontWeight: 900, color: C.text, margin: 0 }}>{selectedStop.name}</h3>
                      <span style={{ fontSize: 10, fontWeight: 800, color: "#f59e0b", letterSpacing: "0.05em", textTransform: "uppercase" }}>BMTC Stop Schedule</span>
                    </div>
                  </div>

                  <div style={{ fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 8 }}>Buses arriving (Route No):</div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {stopDetails.info.arrivals && stopDetails.info.arrivals.length > 0 ? (
                      stopDetails.info.arrivals.map((bus, bIdx) => (
                        <div key={bIdx} style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255,255,255,0.06)", borderRadius: 12, padding: "12px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                          <div>
                            <span style={{ background: "#f59e0b18", color: "#f59e0b", padding: "3px 8px", borderRadius: 6, fontWeight: 900, fontSize: 11.5 }}>
                              {bus.route}
                            </span>
                            <span style={{ marginLeft: 8, fontSize: 11.5, color: C.muted }}>Next arrival at {bus.arrival}</span>
                          </div>
                          <span style={{ fontSize: 11.5, color: C.text, fontWeight: 800 }}>In {bus.wait_min}m</span>
                        </div>
                      ))
                    ) : (
                      <div style={{ color: C.muted, fontSize: 12, textAlign: "center", padding: "20px 0" }}>No upcoming buses in the next hour.</div>
                    )}
                  </div>
                </div>
              )
            ) : (
              <div style={{ textAlign: "center", padding: "80px 20px", color: C.muted, fontSize: 12 }}>
                <div style={{ fontSize: 32, marginBottom: 8 }}>ℹ️</div>
                <div style={{ fontWeight: 700, color: C.text }}>Select a stop or station</div>
                <div style={{ marginTop: 2 }}>Click on any stop on the left list to see incoming buses or line station paths.</div>
              </div>
            )}
          </div>

        </div>

      </div>
    </div>
  );
}



/* ─────────────────────────────────────────────────────────────
   FEATURES BOTTOM SHEET / MODAL
───────────────────────────────────────────────────────────── */
function FeaturesModal({ isOpen, onClose, onOpenTimetable, onOpenRouteLookup, onOpenStopsInfo, onOpenFareCalc, onOpenWeather, isMobile = false }) {
  if (!isOpen) return null;

  const features = [
    {
      id: "timetable",
      title: "Timetable & Schedules",
      badge: "BUS & METRO",
      badgeColor: "#06b6d4",
      desc: "Live departure times, next bus timings, and metro station frequency",
      icon: "clock",
      iconColor: "#06b6d4",
      iconBg: "rgba(6, 182, 212, 0.12)",
      onClick: () => { onClose(); onOpenTimetable(); }
    },
    {
      id: "route_lookup",
      title: "Route Lookup",
      badge: "BUS & METRO",
      badgeColor: "#7c3aed",
      desc: "Full sequence of stops for any BMTC bus route or Namma Metro line",
      icon: "route",
      iconColor: "#a855f7",
      iconBg: "rgba(168, 85, 247, 0.12)",
      onClick: () => { onClose(); onOpenRouteLookup(); }
    },
    {
      id: "stops_info",
      title: "Stops & Stations Info",
      badge: "FACILITIES",
      badgeColor: "#10b981",
      desc: "Nearby bus stops & metro stations with platforms, parking & live arrivals",
      icon: "mappin",
      iconColor: "#10b981",
      iconBg: "rgba(16, 185, 129, 0.12)",
      onClick: () => { onClose(); onOpenStopsInfo(); }
    },
    {
      id: "fare_calc",
      title: "Fare Calculator",
      badge: "MULTI-MODAL",
      badgeColor: "#f59e0b",
      desc: "Compare ticket prices and travel costs across Bus, Metro, Auto, and Cabs",
      icon: "tag",
      iconColor: "#f59e0b",
      iconBg: "rgba(245, 158, 11, 0.12)",
      onClick: () => { onClose(); onOpenFareCalc(); }
    },
    {
      id: "weather_alerts",
      title: "Weather Alerts",
      badge: "RAIN & ADVICE",
      badgeColor: "#3b82f6",
      desc: "Precipitation along your route with tailored wet weather transit guidance",
      icon: "sparkles",
      iconColor: "#3b82f6",
      iconBg: "rgba(59, 130, 246, 0.12)",
      onClick: () => { onClose(); onOpenWeather(); }
    }
  ];

  return (
    <div 
      onClick={onClose}
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        background: "rgba(8, 9, 15, 0.75)",
        backdropFilter: "blur(8px)",
        zIndex: 99998,
        display: "flex",
        alignItems: isMobile ? "flex-end" : "center",
        justifyContent: "center",
        padding: isMobile ? 0 : 20,
        boxSizing: "border-box"
      }}
    >
      <div 
        onClick={e => e.stopPropagation()}
        style={{
          background: C.surface,
          border: `1px solid ${C.border2}`,
          borderRadius: isMobile ? "24px 24px 0 0" : 24,
          width: isMobile ? "100%" : 480,
          maxHeight: isMobile ? "85vh" : "85vh",
          padding: isMobile ? "20px 18px calc(24px + env(safe-area-inset-bottom, 0px))" : 28,
          boxShadow: "0 24px 60px rgba(0, 0, 0, 0.6)",
          display: "flex",
          flexDirection: "column",
          boxSizing: "border-box"
        }}
      >
        {isMobile && (
          <div style={{ width: 40, height: 4, borderRadius: 2, background: C.border2, margin: "0 auto 16px" }} />
        )}

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div>
            <div style={{ fontSize: 18, fontWeight: 900, color: C.text, letterSpacing: "-0.03em" }}>
              Transit Features & Services
            </div>
            <div style={{ fontSize: 11, color: C.muted, marginTop: 2, fontWeight: 600 }}>
              Timetables, stops, routes & fare tools
            </div>
          </div>
          <button 
            onClick={onClose}
            style={{
              background: C.dim,
              border: `1px solid ${C.border}`,
              color: C.muted,
              borderRadius: "50%",
              width: 32,
              height: 32,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              cursor: "pointer",
              fontSize: 14
            }}
          >
            ✕
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 10, overflowY: "auto", maxHeight: "60vh", paddingRight: 2 }}>
          {features.map(f => (
            <div
              key={f.id}
              onClick={f.onClick}
              style={{
                display: "flex",
                alignItems: "center",
                gap: 14,
                padding: "14px 16px",
                borderRadius: 16,
                background: C.card,
                border: `1px solid ${C.border}`,
                cursor: "pointer",
                transition: "all 0.2s ease"
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = C.dim;
                e.currentTarget.style.borderColor = C.accent + "44";
                e.currentTarget.style.transform = "translateY(-1px)";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = C.card;
                e.currentTarget.style.borderColor = C.border;
                e.currentTarget.style.transform = "none";
              }}
            >
              <div style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                background: f.iconBg,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0
              }}>
                <Ic n={f.icon} s={19} c={f.iconColor} sw={2.2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <span style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{f.title}</span>
                  <span style={{
                    fontSize: 9,
                    fontWeight: 800,
                    padding: "2px 6px",
                    borderRadius: 6,
                    background: f.badgeColor + "18",
                    color: f.badgeColor,
                    letterSpacing: "0.04em"
                  }}>
                    {f.badge}
                  </span>
                </div>
                <div style={{ fontSize: 11.5, color: C.muted, marginTop: 3, fontWeight: 500, lineHeight: 1.3 }}>
                  {f.desc}
                </div>
              </div>
              <span style={{ color: C.muted, fontSize: 16, fontWeight: 700 }}>→</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   WEATHER ALERTS & ROUTE REPORT MODAL
───────────────────────────────────────────────────────────── */
function WeatherReportModal({ stops, sourceName, destName, onClose, isMobile = false }) {
  const [searchValue, setSearchValue] = useState("");
  const [loading, setLoading] = useState(false);
  const [weatherData, setWeatherData] = useState(null);
  
  const [srcSearch, setSrcSearch] = useState(sourceName || "");
  const [dstSearch, setDstSearch] = useState(destName || "");
  const [routeWeather, setRouteWeather] = useState(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const fetchSingleWeather = async (lat, lng, name) => {
    setLoading(true);
    setWeatherData(null);
    try {
      const res = await fetch(`${API_BASE}/api/weather/report?lat=${lat}&lng=${lng}&location_name=${encodeURIComponent(name)}`);
      const data = await res.json();
      setWeatherData(data);
    } catch (err) {
      console.error("Error fetching single weather:", err);
    } finally {
      setLoading(false);
    }
  };

  const fetchRouteWeather = async (srcLat, srcLng, srcName, dstLat, dstLng, dstName) => {
    setLoadingRoute(true);
    setRouteWeather(null);
    try {
      const [srcRes, dstRes] = await Promise.all([
        fetch(`${API_BASE}/api/weather/report?lat=${srcLat}&lng=${srcLng}&location_name=${encodeURIComponent(srcName)}`),
        fetch(`${API_BASE}/api/weather/report?lat=${dstLat}&lng=${dstLng}&location_name=${encodeURIComponent(dstName)}`)
      ]);
      const srcData = await srcRes.json();
      const dstData = await dstRes.json();
      
      setRouteWeather({
        source: srcData,
        destination: dstData
      });
    } catch (err) {
      console.error("Error fetching route weather:", err);
    } finally {
      setLoadingRoute(false);
    }
  };

  useEffect(() => {
    if (searchValue) {
      const match = searchValue.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
      if (match) {
        const lat = parseFloat(match[1]);
        const lng = parseFloat(match[2]);
        const name = searchValue.split("(")[0].trim();
        fetchSingleWeather(lat, lng, name);
      }
    }
  }, [searchValue]);

  useEffect(() => {
    const srcMatch = srcSearch.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
    const dstMatch = dstSearch.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
    if (srcMatch && dstMatch) {
      const sLat = parseFloat(srcMatch[1]);
      const sLng = parseFloat(srcMatch[2]);
      const sName = srcSearch.split("(")[0].trim();
      
      const dLat = parseFloat(dstMatch[1]);
      const dLng = parseFloat(dstMatch[2]);
      const dName = dstSearch.split("(")[0].trim();
      
      fetchRouteWeather(sLat, sLng, sName, dLat, dLng, dName);
    }
  }, [srcSearch, dstSearch]);

  useEffect(() => {
    fetchSingleWeather(12.9716, 77.5946, "Bengaluru (Central)");
    
    if (sourceName && destName) {
      const srcMatch = sourceName.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
      const dstMatch = destName.match(/\(\s*(-?\d+\.\d+)\s*,\s*(-?\d+\.\d+)\s*\)/);
      if (srcMatch && dstMatch) {
        fetchRouteWeather(
          parseFloat(srcMatch[1]), parseFloat(srcMatch[2]), sourceName.split("(")[0].trim(),
          parseFloat(dstMatch[1]), parseFloat(dstMatch[2]), destName.split("(")[0].trim()
        );
      }
    }
  }, []);

  const getWeatherIcon = (status) => {
    switch (status) {
      case "light rain": return "🌧️";
      case "heavy rain": return "⛈️";
      default: return "☀️";
    }
  };

  const getRouteAdvice = (srcW, dstW) => {
    if (!srcW || !dstW) return "";
    const isSrcRain = srcW.status?.includes("rain");
    const isDstRain = dstW.status?.includes("rain");
    
    if (isSrcRain && isDstRain) {
      return {
        warning: "🌧️ Unified Rain Warning: Precipitation detected across your entire route.",
        advice: "Both source and destination are experiencing rain. Avoid cycling or open two-wheelers. We highly recommend booking a cab or taking Namma Metro for a fully covered, dry journey."
      };
    } else if (isSrcRain) {
      return {
        warning: "☔ Localized Rain: Wet conditions at your origin point.",
        advice: "It is currently raining at your starting location, but clear at the destination. We suggest starting in a cab or metro to stay dry."
      };
    } else if (isDstRain) {
      return {
        warning: "⚠️ Destination Storm Alert: Wet weather awaits at your destination.",
        advice: "Skies are clear here, but rain is falling at your destination. Ensure you carry an umbrella, and prefer closed transit modes (Metro/Cabs) to avoid getting caught in the downpour upon arrival."
      };
    } else {
      return {
        warning: "✨ Ideal Weather Conditions along route.",
        advice: "Skies are clear at both ends! This is the perfect weather for cycling, walking, or riding two-wheelers. Safe travels!"
      };
    }
  };

  const advice = routeWeather ? getRouteAdvice(routeWeather.source, routeWeather.destination) : null;

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999,
      padding: isMobile ? 10 : 20,
      boxSizing: "border-box"
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: isMobile ? 20 : 24,
        width: isMobile ? "100%" : 780,
        maxWidth: 780,
        height: isMobile ? "90vh" : "80vh",
        padding: isMobile ? "18px 14px" : 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 16,
        boxSizing: "border-box"
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: isMobile ? 16 : 18, fontWeight: 900, color: C.text, margin: 0 }}>Weather Alerts & Route Forecaster</h2>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Check real-time weather details for any location or view warnings along your active journey path</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        <div style={{ background: C.bg, border: `1px solid ${C.border2}`, borderRadius: 16, padding: isMobile ? "12px 14px" : 16, display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ position: "relative", zIndex: 10 }}>
            <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>Check Weather for a Location</label>
            <StopInput
              value={searchValue}
              onChange={setSearchValue}
              placeholder="Search city, neighborhood, or custom location..."
              dot={C.accent}
              options={stops?.all || []}
            />
          </div>
        </div>

        <div style={{ flex: 1, display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr 1.2fr", gap: isMobile ? 16 : 18, minHeight: 0, overflowY: isMobile ? "auto" : "visible" }}>
          
          <div style={{ display: "flex", flexDirection: "column", borderRight: isMobile ? "none" : `1px solid ${C.border2}`, borderBottom: isMobile ? `1px solid ${C.border2}` : "none", paddingRight: isMobile ? 0 : 16, paddingBottom: isMobile ? 16 : 0, minHeight: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 12, letterSpacing: "0.05em" }}>
              LOCATION REPORT
            </div>
            
            <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 10 }}>
              {loading ? (
                <div style={{ textAlign: "center", padding: "60px 0" }}>
                  <div style={{ width: 28, height: 28, border: `2.5px solid ${C.accent}20`, borderTop: `2.5px solid ${C.accent}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 10px" }}></div>
                  <div style={{ color: C.muted, fontSize: 11.5 }}>Fetching local forecast...</div>
                </div>
              ) : weatherData ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.06)", borderRadius: 16, padding: 18, textAlign: "center" }}>
                    <div style={{ fontSize: 36, marginBottom: 4 }}>{getWeatherIcon(weatherData.status)}</div>
                    <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>{weatherData.location}</div>
                    <div style={{ fontSize: 24, fontWeight: 900, color: C.text, margin: "6px 0" }}>{weatherData.temp}°C</div>
                    <div style={{ fontSize: 11, fontWeight: 800, color: weatherData.status?.includes("rain") ? C.accent : C.green, textTransform: "uppercase", letterSpacing: "0.05em" }}>
                      {weatherData.status}
                    </div>
                  </div>

                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                    <div style={{ background: "rgba(255, 255, 255, 0.01)", border: "1px solid rgba(255, 255, 255, 0.04)", borderRadius: 12, padding: "10px 12px" }}>
                      <div style={{ fontSize: 9.5, color: C.muted, fontWeight: 700 }}>MIN / MAX TEMP</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginTop: 2 }}>{weatherData.temp_min}°C - {weatherData.temp_max}°C</div>
                    </div>
                    <div style={{ background: "rgba(255, 255, 255, 0.01)", border: "1px solid rgba(255, 255, 255, 0.04)", borderRadius: 12, padding: "10px 12px" }}>
                      <div style={{ fontSize: 9.5, color: C.muted, fontWeight: 700 }}>RAIN PROBABILITY</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginTop: 2 }}>{weatherData.rain_probability}%</div>
                    </div>
                    <div style={{ background: "rgba(255, 255, 255, 0.01)", border: "1px solid rgba(255, 255, 255, 0.04)", borderRadius: 12, padding: "10px 12px" }}>
                      <div style={{ fontSize: 9.5, color: C.muted, fontWeight: 700 }}>RELATIVE HUMIDITY</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginTop: 2 }}>{weatherData.humidity}%</div>
                    </div>
                    <div style={{ background: "rgba(255, 255, 255, 0.01)", border: "1px solid rgba(255, 255, 255, 0.04)", borderRadius: 12, padding: "10px 12px" }}>
                      <div style={{ fontSize: 9.5, color: C.muted, fontWeight: 700 }}>WIND SPEED</div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: C.text, marginTop: 2 }}>{weatherData.wind_speed} km/h</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "40px 10px", color: C.muted, fontSize: 11.5 }}>
                  Enter a location above to load weather details.
                </div>
              )}
            </div>
          </div>

          <div style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 12, letterSpacing: "0.05em" }}>
              ROUTE TRANSIT WEATHER
            </div>
            
            <div style={{ background: C.bg, border: `1px solid ${C.border2}`, borderRadius: 14, padding: "12px 14px", display: "flex", flexDirection: "column", gap: 10, position: "relative", zIndex: 30, marginBottom: 14 }}>
              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                <div style={{ position: "relative", zIndex: 20 }}>
                  <label style={{ fontSize: 9.5, fontWeight: 800, color: C.muted, marginBottom: 4, display: "block" }}>ROUTE SOURCE</label>
                  <StopInput value={srcSearch} onChange={setSrcSearch} placeholder="Start point..." dot={C.green} options={stops?.all || []} />
                </div>
                <div style={{ position: "relative", zIndex: 10 }}>
                  <label style={{ fontSize: 9.5, fontWeight: 800, color: C.muted, marginBottom: 4, display: "block" }}>ROUTE DESTINATION</label>
                  <StopInput value={dstSearch} onChange={setDstSearch} placeholder="End point..." dot={C.red} options={stops?.all || []} />
                </div>
              </div>
            </div>

            <div style={{ flex: 1, overflowY: "auto", paddingRight: 4 }}>
              {loadingRoute ? (
                <div style={{ textAlign: "center", padding: "60px 0" }}>
                  <div style={{ width: 32, height: 32, border: `2.5px solid ${C.accent}20`, borderTop: `2.5px solid ${C.accent}`, borderRadius: "50%", animation: "spin 0.8s linear infinite", margin: "0 auto 12px" }}></div>
                  <div style={{ color: C.muted, fontSize: 12 }}>Computing route weather metrics...</div>
                </div>
              ) : routeWeather ? (
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                    <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.06)", borderRadius: 12, padding: "10px 14px" }}>
                      <span style={{ fontSize: 9.5, fontWeight: 800, color: C.green }}>START POINT</span>
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{routeWeather.source.location}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                        <span style={{ fontSize: 16 }}>{getWeatherIcon(routeWeather.source.status)}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{routeWeather.source.temp}°C · {routeWeather.source.status}</span>
                      </div>
                    </div>
                    
                    <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.06)", borderRadius: 12, padding: "10px 14px" }}>
                      <span style={{ fontSize: 9.5, fontWeight: 800, color: C.red }}>DESTINATION</span>
                      <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{routeWeather.destination.location}</div>
                      <div style={{ display: "flex", alignItems: "center", gap: 6, marginTop: 4 }}>
                        <span style={{ fontSize: 16 }}>{getWeatherIcon(routeWeather.destination.status)}</span>
                        <span style={{ fontSize: 12, fontWeight: 700, color: C.text }}>{routeWeather.destination.temp}°C · {routeWeather.destination.status}</span>
                      </div>
                    </div>
                  </div>

                  {advice && (
                    <div style={{
                      background: routeWeather.source.status?.includes("rain") || routeWeather.destination.status?.includes("rain") ? "rgba(245, 158, 11, 0.08)" : "rgba(16, 185, 129, 0.08)",
                      border: `1.5px solid ${routeWeather.source.status?.includes("rain") || routeWeather.destination.status?.includes("rain") ? "#f59e0b44" : "#10b98144"}`,
                      borderRadius: 16, padding: 16, display: "flex", flexDirection: "column", gap: 6
                    }}>
                      <div style={{ fontSize: 12, fontWeight: 900, color: routeWeather.source.status?.includes("rain") || routeWeather.destination.status?.includes("rain") ? "#d97706" : "#059669" }}>
                        {advice.warning}
                      </div>
                      <div style={{ fontSize: 11.5, color: C.text, lineHeight: 1.5, fontWeight: 500 }}>
                        {advice.advice}
                      </div>
                    </div>
                  )}

                </div>
              ) : (
                <div style={{ textAlign: "center", padding: "60px 20px", color: C.muted, fontSize: 12 }}>
                  <div style={{ fontSize: 32, marginBottom: 8 }}>🧭</div>
                  <div style={{ fontWeight: 700, color: C.text }}>No route weather loaded</div>
                  <div style={{ marginTop: 2 }}>Enter a Route Source and Destination to compute traveling weather advice and precipitation warnings.</div>
                </div>
              )}
            </div>
          </div>

        </div>

      </div>
    </div>
  );
}


/* ─────────────────────────────────────────────────────────────
   LIVE MAP MODAL  (full-screen map with search + route lookup)
───────────────────────────────────────────────────────────── */
function LiveMapModal({ initialMapStyle, useOsm, setUseOsm, stops, onSelectRoute, onClose }) {
  const [liveMapStyle, setLiveMapStyle] = useState(initialMapStyle || "dark");
  const [livePanel, setLivePanel] = useState(null); // 'search' | 'route' | null
  const [routeSrc, setRouteSrc] = useState("");
  const [routeDst, setRouteDst] = useState("");
  const [searchMarkerRef] = useState({ current: null });
  const searchInputRef = useRef(null);
  const autocompleteRef = useRef(null);

  // Set up Places Autocomplete for search box
  useEffect(() => {
    if (livePanel !== "search") return;
    if (!window.google?.maps?.places || !searchInputRef.current) return;
    if (autocompleteRef.current) return;
    const ac = new window.google.maps.places.Autocomplete(searchInputRef.current, {
      componentRestrictions: { country: "in" },
      fields: ["name", "geometry", "formatted_address"],
    });
    ac.addListener("place_changed", () => {
      const place = ac.getPlace();
      if (place?.geometry?.location) {
        const loc = place.geometry.location;
        if (window.gMapInstance) {
          window.gMapInstance.panTo(loc);
          window.gMapInstance.setZoom(16);
          if (searchMarkerRef.current) searchMarkerRef.current.setMap(null);
          const m = new window.google.maps.Marker({
            position: loc,
            map: window.gMapInstance,
            title: place.name,
            animation: window.google.maps.Animation.DROP,
          });
          const info = new window.google.maps.InfoWindow({
            content: `<div style="font-family:sans-serif;padding:4px 2px"><strong>${place.name}</strong><br/><span style="font-size:12px;color:#666">${place.formatted_address || ""}</span></div>`,
          });
          m.addListener("click", () => info.open(window.gMapInstance, m));
          info.open(window.gMapInstance, m);
          searchMarkerRef.current = m;
        }
      }
    });
    autocompleteRef.current = ac;
  }, [livePanel, searchMarkerRef]);

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, width: "100vw", height: "100vh",
      display: "flex", flexDirection: "column", zIndex: 99999,
      background: C.surface
    }}>
      {/* ── Top Header Bar ── */}
      <div style={{
        height: 60, minHeight: 60, display: "flex", alignItems: "center",
        justifyContent: "space-between", padding: "0 16px",
        background: C.surface, borderBottom: `1px solid ${C.border}`,
        zIndex: 100001, flexShrink: 0, gap: 12
      }}>
        {/* Left: Title */}
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 14, fontWeight: 900, color: C.text }}>🗺️ Live Map</span>
          <span style={{ fontSize: 10, color: C.muted }}>Bengaluru Transit Network</span>
        </div>

        {/* Center: Panel toggles */}
        <div style={{
          display: "flex", gap: 6,
          background: C.card, border: `1px solid ${C.border}`,
          borderRadius: 12, padding: 5, flexShrink: 0
        }}>
          {[
            { id: "search", emoji: "📍", label: "Search a Place", color: "#ec4899" },
            { id: "route", emoji: "🔍", label: "Route Lookup", color: C.accent },
          ].map(btn => (
            <button key={btn.id}
              onClick={() => setLivePanel(livePanel === btn.id ? null : btn.id)}
              style={{
                background: livePanel === btn.id ? btn.color + "20" : "transparent",
                border: `1.5px solid ${livePanel === btn.id ? btn.color : "transparent"}`,
                borderRadius: 8, padding: "6px 12px",
                color: livePanel === btn.id ? btn.color : C.muted,
                fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit"
              }}
            >{btn.emoji} {btn.label}</button>
          ))}
        </div>

        {/* Right: Style + Close */}
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <div style={{
            display: "flex", gap: 4,
            background: C.card, border: `1px solid ${C.border}`,
            borderRadius: 12, padding: 5
          }}>
            {[
              { k: "dark", emoji: "🌙", label: "Dark" },
              { k: "light", emoji: "☀️", label: "Light" },
              { k: "satellite", emoji: "🛰️", label: "Satellite" },
              { k: "terrain", emoji: "🏔️", label: "Terrain" },
            ].map(t => (
              <button key={t.k}
                onClick={() => setLiveMapStyle(t.k)}
                style={{
                  background: liveMapStyle === t.k ? C.accent + "18" : "transparent",
                  border: `1.5px solid ${liveMapStyle === t.k ? C.accent : "transparent"}`,
                  borderRadius: 8, padding: "6px 10px",
                  color: liveMapStyle === t.k ? C.accent : C.muted,
                  fontSize: 11, fontWeight: 700, cursor: "pointer", fontFamily: "inherit"
                }}
              >{t.emoji} {t.label}</button>
            ))}
          </div>
          <button onClick={onClose}
            style={{
              background: C.card, border: `1px solid ${C.border}`,
              width: 38, height: 38, borderRadius: "50%",
              color: C.text, fontSize: 16, cursor: "pointer",
              display: "flex", alignItems: "center", justifyContent: "center"
            }}
          >✕</button>
        </div>
      </div>

      {/* ── Body: side panel + map ── */}
      <div style={{ display: "flex", flex: 1, overflow: "hidden" }}>

        {/* Side Panel */}
        {livePanel && (
          <div style={{
            width: 320, flexShrink: 0,
            background: C.surface, borderRight: `1px solid ${C.border}`,
            overflowY: "auto", display: "flex", flexDirection: "column"
          }}>
            {livePanel === "search" && (
              <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 900, color: C.text, marginBottom: 4 }}>📍 Search a Place</div>
                  <div style={{ fontSize: 11, color: C.muted }}>Find any location in Bengaluru and jump to it on the map</div>
                </div>
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Type any place, landmark, area…"
                  style={{
                    width: "100%", background: C.card, border: `1.5px solid ${C.border2}`,
                    borderRadius: 12, color: C.text, padding: "11px 14px", fontSize: 13,
                    outline: "none", fontFamily: "inherit", boxSizing: "border-box"
                  }}
                />
                <div style={{
                  fontSize: 11, color: C.muted, lineHeight: 1.6,
                  background: C.card, borderRadius: 10, padding: "10px 14px",
                  border: `1px solid ${C.border}`
                }}>
                  💡 Select a suggestion from the dropdown to instantly pan the map to that location and drop a marker.
                </div>
              </div>
            )}

            {livePanel === "route" && (
              <div style={{ padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                <div>
                  <div style={{ fontSize: 15, fontWeight: 900, color: C.text, marginBottom: 4 }}>🔍 Route Lookup for a Journey</div>
                  <div style={{ fontSize: 11, color: C.muted }}>Enter source and destination to open the full journey planner</div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 5 }}>From (Source)</div>
                    <StopInput
                      value={routeSrc} onChange={setRouteSrc}
                      placeholder="Origin stop or area..." dot={C.green}
                      options={stops?.all || []} showGps={true}
                    />
                  </div>
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase", marginBottom: 5 }}>To (Destination)</div>
                    <StopInput
                      value={routeDst} onChange={setRouteDst}
                      placeholder="Destination stop or area..." dot={C.red}
                      options={stops?.all || []}
                    />
                  </div>
                </div>
                <button
                  onClick={() => {
                    if (!routeSrc || !routeDst) { alert("Please enter both source and destination."); return; }
                    onSelectRoute(routeSrc, routeDst);
                    onClose();
                  }}
                  style={{
                    background: C.accent, color: "white", border: "none",
                    borderRadius: 12, padding: "12px", fontSize: 13,
                    fontWeight: 700, cursor: "pointer", fontFamily: "inherit"
                  }}
                >🗺️ Plan this Journey</button>
                <div style={{
                  fontSize: 11, color: C.muted, lineHeight: 1.6,
                  background: C.card, borderRadius: 10, padding: "10px 14px",
                  border: `1px solid ${C.border}`
                }}>
                  💡 Closes the Live Map and opens the journey planner with your route pre-filled.
                </div>
              </div>
            )}
          </div>
        )}

        {/* Map fills remaining space — key forces remount on style change */}
        <div style={{ flex: 1, height: "100%", position: "relative" }}>
          <GoogleMap
            key={`live-map-${liveMapStyle}`}
            src="" dst="" segments={null} activeMode={null}
            activeSegmentIndex={null} setActiveSegmentIndex={() => {}}
            useOsm={useOsm} setUseOsm={setUseOsm}
            mapStyle={liveMapStyle}
          />
        </div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   FARE GUIDE MODAL (Official BMTC Gazette & Metro Guide)
───────────────────────────────────────────────────────────── */
const ORDINARY_SLABS_2025 = [
  { stage: 1, dist: "2.0 km", adult: "₹6.00", child: "₹3.00", senior: "₹5.00" },
  { stage: 2, dist: "4.0 km", adult: "₹12.00", child: "₹6.00", senior: "₹9.00" },
  { stage: 3, dist: "6.0 km", adult: "₹18.00", child: "₹9.00", senior: "₹14.00" },
  { stage: 4, dist: "8.0 km", adult: "₹23.00", child: "₹12.00", senior: "₹18.00" },
  { stage: 5, dist: "10.0 km", adult: "₹23.00", child: "₹12.00", senior: "₹18.00" },
  { stage: 6, dist: "12.0 km", adult: "₹24.00", child: "₹12.00", senior: "₹18.00" },
  { stage: 7, dist: "14.0 km", adult: "₹24.00", child: "₹12.00", senior: "₹18.00" },
  { stage: 8, dist: "16.0 km", adult: "₹28.00", child: "₹14.00", senior: "₹21.00" },
  { stage: 9, dist: "18.0 km", adult: "₹28.00", child: "₹14.00", senior: "₹21.00" },
  { stage: 10, dist: "20.0 km", adult: "₹28.00", child: "₹14.00", senior: "₹21.00" },
  { stage: 11, dist: "22.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 12, dist: "24.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 13, dist: "26.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 14, dist: "28.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 15, dist: "30.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 16, dist: "32.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 17, dist: "34.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 18, dist: "36.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 19, dist: "38.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 20, dist: "40.0 km", adult: "₹30.00", child: "₹15.00", senior: "₹23.00" },
  { stage: 21, dist: "42.0 km", adult: "₹32.00", child: "₹16.00", senior: "₹24.00" },
  { stage: 22, dist: "44.0 km", adult: "₹32.00", child: "₹16.00", senior: "₹24.00" },
  { stage: 23, dist: "46.0 km", adult: "₹32.00", child: "₹16.00", senior: "₹24.00" },
  { stage: 24, dist: "48.0 km", adult: "₹32.00", child: "₹16.00", senior: "₹24.00" },
  { stage: 25, dist: "50.0 km", adult: "₹32.00", child: "₹16.00", senior: "₹24.00" },
];

const VAJRA_SLABS_2025 = [
  { stage: 1, dist: "2.0 km", basic: "₹14.29", gst: "₹0.71", adult: "₹15.00", child: "₹10.00", senior: "₹15.00" },
  { stage: 2, dist: "4.0 km", basic: "₹19.05", gst: "₹0.95", adult: "₹20.00", child: "₹10.00", senior: "₹15.00" },
  { stage: 3, dist: "6.0 km", basic: "₹23.81", gst: "₹1.19", adult: "₹25.00", child: "₹15.00", senior: "₹20.00" },
  { stage: 4, dist: "8.0 km", basic: "₹28.57", gst: "₹1.43", adult: "₹30.00", child: "₹15.00", senior: "₹25.00" },
  { stage: 5, dist: "10.0 km", basic: "₹28.57", gst: "₹1.43", adult: "₹30.00", child: "₹15.00", senior: "₹25.00" },
  { stage: 6, dist: "12.0 km", basic: "₹33.33", gst: "₹1.67", adult: "₹35.00", child: "₹20.00", senior: "₹30.00" },
  { stage: 7, dist: "14.0 km", basic: "₹33.33", gst: "₹1.67", adult: "₹35.00", child: "₹20.00", senior: "₹30.00" },
  { stage: 8, dist: "16.0 km", basic: "₹38.09", gst: "₹1.91", adult: "₹40.00", child: "₹20.00", senior: "₹30.00" },
  { stage: 9, dist: "18.0 km", basic: "₹38.09", gst: "₹1.91", adult: "₹40.00", child: "₹20.00", senior: "₹30.00" },
  { stage: 10, dist: "20.0 km", basic: "₹38.09", gst: "₹1.91", adult: "₹40.00", child: "₹20.00", senior: "₹30.00" },
  { stage: 11, dist: "22.0 km", basic: "₹42.86", gst: "₹2.14", adult: "₹45.00", child: "₹25.00", senior: "₹35.00" },
  { stage: 12, dist: "24.0 km", basic: "₹42.86", gst: "₹2.14", adult: "₹45.00", child: "₹25.00", senior: "₹35.00" },
  { stage: 13, dist: "26.0 km", basic: "₹42.86", gst: "₹2.14", adult: "₹45.00", child: "₹25.00", senior: "₹35.00" },
  { stage: 14, dist: "28.0 km", basic: "₹47.62", gst: "₹2.38", adult: "₹50.00", child: "₹25.00", senior: "₹40.00" },
  { stage: 15, dist: "30.0 km", basic: "₹47.62", gst: "₹2.38", adult: "₹50.00", child: "₹25.00", senior: "₹40.00" },
  { stage: 16, dist: "32.0 km", basic: "₹47.62", gst: "₹2.38", adult: "₹50.00", child: "₹25.00", senior: "₹40.00" },
  { stage: 17, dist: "34.0 km", basic: "₹52.38", gst: "₹2.62", adult: "₹55.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 18, dist: "36.0 km", basic: "₹52.38", gst: "₹2.62", adult: "₹55.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 19, dist: "38.0 km", basic: "₹52.38", gst: "₹2.62", adult: "₹55.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 20, dist: "40.0 km", basic: "₹57.14", gst: "₹2.86", adult: "₹60.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 21, dist: "42.0 km", basic: "₹57.14", gst: "₹2.86", adult: "₹60.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 22, dist: "44.0 km", basic: "₹57.14", gst: "₹2.86", adult: "₹60.00", child: "₹30.00", senior: "₹45.00" },
  { stage: 23, dist: "46.0 km", basic: "₹61.90", gst: "₹3.10", adult: "₹65.00", child: "₹35.00", senior: "₹50.00" },
  { stage: 24, dist: "48.0 km", basic: "₹61.90", gst: "₹3.10", adult: "₹65.00", child: "₹35.00", senior: "₹50.00" },
  { stage: 25, dist: "50.0 km", basic: "₹61.90", gst: "₹3.10", adult: "₹65.00", child: "₹35.00", senior: "₹50.00" },
];

const VAYU_VAJRA_ROUTES_DATA = [
  { route: "KIA-4", dest: "HAL Main Gate", via: "Marathahalli, Hebbal, Hunasamaranahalli", time: "1h 45m" },
  { route: "KIA-4A", dest: "Whitefield TTMC", via: "Hope Farm, Kadugodi, Budigere Cross", time: "1h 40m" },
  { route: "KIA-5", dest: "Banashankari TTMC", via: "Jayanagar 4th Block, Shanthinagar, Hebbal", time: "2h 00m" },
  { route: "KIA-5D", dest: "Brigade Meadows", via: "Konanakunte Cross, Banashankari, Hebbal", time: "2h 20m" },
  { route: "KIA-6", dest: "Kadugodi Bus Station", via: "ITPL, KR Puram, Hebbal", time: "2h 05m" },
  { route: "KIA-6A", dest: "Hope Farm", via: "Seegehalli, Hoskote, Budigere Cross", time: "1h 35m" },
  { route: "KIA-7", dest: "HSR BDA Complex", via: "Agara, Koramangala, Domlur, Hebbal", time: "1h 55m" },
  { route: "KIA-7A", dest: "HSR Layout 5th Main", via: "Silk Board, St. John's, Hebbal", time: "2h 00m" },
  { route: "KIA-8", dest: "Electronic City", via: "Silk Board, Madiwala, Hebbal", time: "2h 10m" },
  { route: "KIA-8A", dest: "Chandapura", via: "Electronic City, Silk Board, Hebbal", time: "2h 30m" },
  { route: "KIA-8B", dest: "Kuvempunagar", via: "BTM Layout, Silk Board, Hebbal", time: "2h 05m" },
  { route: "KIA-8C", dest: "Sarjapur", via: "Carmelaram, Dommasandra, Whitefield, Budigere", time: "2h 00m" },
  { route: "KIA-8D", dest: "Doddakannelli", via: "Bellandur, Marathahalli, Hebbal", time: "1h 50m" },
  { route: "KIA-8E", dest: "Wipro Gate / Electronic City Ph-2", via: "Begur, Silk Board, Hebbal", time: "2h 15m" },
  { route: "KIA-8H", dest: "Attibele", via: "Electronic City, Silk Board, Hebbal", time: "2h 40m" },
  { route: "KIA-9", dest: "Kempegowda Bus Station (Majestic)", via: "Anand Rao Circle, Mehkri Circle, Hebbal", time: "1h 15m" },
  { route: "KIA-9H", dest: "Majestic / Yeshwantpur", via: "Yeshwantpur TTMC, Hebbal", time: "1h 10m" },
  { route: "KIA-10", dest: "Vijayanagar TTMC", via: "Rajajinagar, Yeshwantpur, Hebbal", time: "1h 35m" },
  { route: "KIA-14", dest: "BTM Layout", via: "Dairy Circle, Shanthinagar, Hebbal", time: "1h 45m" },
  { route: "KIA-15", dest: "Royal Meenakshi Mall", via: "Bannerghatta Road, Dairy Circle, Hebbal", time: "2h 10m" },
  { route: "KIA-15A", dest: "Anekal", via: "Jigani, Bannerghatta Circle, Dairy Circle, Hebbal", time: "2h 35m" },
];

function FareGuideModal({ onClose }) {
  const [guideTab, setGuideTab] = useState("ordinary"); // "ordinary" | "vajra" | "vayuvajra" | "passes"

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 24, width: 780, maxHeight: "85vh", padding: 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 16
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <h2 style={{ fontSize: 18, fontWeight: 900, color: C.text, margin: 0 }}>Bengaluru Transit Fare & Pass Guide</h2>
              <span style={{ fontSize: 10, fontWeight: 800, padding: "2px 8px", borderRadius: 6, background: "rgba(16, 185, 129, 0.15)", color: "#10b981", border: "1px solid rgba(16, 185, 129, 0.3)" }}>
                Official 2025/2026 Gazette
              </span>
            </div>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Official revised fare charts for Ordinary, Vajra AC, Vayu Vajra Airport & Metro passes</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        {/* Tab Selector */}
        <div style={{ display: "flex", gap: 8, borderBottom: `1px solid ${C.border2}`, paddingBottom: 10 }}>
          {[
            { id: "ordinary", label: "Ordinary Bus (Annexure-1)", icon: "🚌" },
            { id: "vajra", label: "Vajra AC (Annexure-2)", icon: "❄️" },
            { id: "vayuvajra", label: "Vayu Vajra (Airport)", icon: "✈️" },
            { id: "passes", label: "Passes & Smart Card", icon: "🎫" },
          ].map((tab) => {
            const isSel = guideTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setGuideTab(tab.id)}
                style={{
                  background: isSel ? "rgba(16, 185, 129, 0.12)" : "rgba(255, 255, 255, 0.03)",
                  border: `1px solid ${isSel ? "#10b981" : C.border2}`,
                  color: isSel ? "#10b981" : C.muted,
                  borderRadius: 10, padding: "7px 13px", fontSize: 12, fontWeight: 700,
                  cursor: "pointer", display: "flex", alignItems: "center", gap: 6,
                  transition: "all 0.15s ease"
                }}
              >
                <span>{tab.icon}</span>
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, paddingRight: 4 }}>
          
          {/* TAB 1: ORDINARY BUS SLABS */}
          {guideTab === "ordinary" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ background: "rgba(16, 185, 129, 0.05)", border: "1px solid rgba(16, 185, 129, 0.2)", borderRadius: 12, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#10b981" }}>BMTC Ordinary Service Fare (Annexure - 1)</div>
                  <div style={{ fontSize: 11, color: C.muted }}>Revised w.e.f. 04/05.01.2025 • Stages 1 to 25 (up to 50 km)</div>
                </div>
                <div style={{ fontSize: 11, color: C.text, fontWeight: 700 }}>Beyond 50 km: Flat ₹32.00</div>
              </div>

              <div style={{ maxHeight: 360, overflowY: "auto", border: `1px solid ${C.border2}`, borderRadius: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5, textAlign: "left" }}>
                  <thead style={{ position: "sticky", top: 0, background: C.surface, zIndex: 1 }}>
                    <tr style={{ borderBottom: `1.5px solid ${C.border2}` }}>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>STAGE</th>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>DISTANCE</th>
                      <th style={{ padding: "10px 12px", color: "#10b981", fontWeight: 800 }}>ADULT FARE</th>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>CHILD FARE</th>
                      <th style={{ padding: "10px 12px", color: C.accent, fontWeight: 800 }}>SENIOR CITIZENS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ORDINARY_SLABS_2025.map((row) => (
                      <tr key={row.stage} style={{ borderBottom: `1px solid ${C.border}`, background: row.stage % 2 === 0 ? "rgba(255,255,255,0.015)" : "transparent" }}>
                        <td style={{ padding: "8px 12px", fontWeight: 700, color: C.text }}>Stage {row.stage}</td>
                        <td style={{ padding: "8px 12px", color: C.muted }}>{row.dist}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 800, color: "#10b981" }}>{row.adult}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 600, color: C.text }}>{row.child}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 700, color: C.accent }}>{row.senior}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 2: VAJRA AC SLABS */}
          {guideTab === "vajra" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ background: "rgba(59, 130, 246, 0.05)", border: "1px solid rgba(59, 130, 246, 0.2)", borderRadius: 12, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#3b82f6" }}>Vajra Air-Conditioned Services (Annexure - 2)</div>
                  <div style={{ fontSize: 11, color: C.muted }}>Revised w.e.f. 04/05.01.2025 • Basic Fare + 5% GST Included • Stages 1 to 25</div>
                </div>
                <div style={{ fontSize: 11, color: C.text, fontWeight: 700 }}>Beyond 50 km: Flat ₹65.00</div>
              </div>

              <div style={{ maxHeight: 360, overflowY: "auto", border: `1px solid ${C.border2}`, borderRadius: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5, textAlign: "left" }}>
                  <thead style={{ position: "sticky", top: 0, background: C.surface, zIndex: 1 }}>
                    <tr style={{ borderBottom: `1.5px solid ${C.border2}` }}>
                      <th style={{ padding: "10px 10px", color: C.muted, fontWeight: 800 }}>STAGE</th>
                      <th style={{ padding: "10px 10px", color: C.muted, fontWeight: 800 }}>DISTANCE</th>
                      <th style={{ padding: "10px 10px", color: C.muted, fontWeight: 600 }}>BASIC</th>
                      <th style={{ padding: "10px 10px", color: C.muted, fontWeight: 600 }}>GST 5%</th>
                      <th style={{ padding: "10px 10px", color: "#3b82f6", fontWeight: 800 }}>ADULT TOTAL</th>
                      <th style={{ padding: "10px 10px", color: C.muted, fontWeight: 800 }}>CHILD</th>
                      <th style={{ padding: "10px 10px", color: C.accent, fontWeight: 800 }}>SENIOR</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VAJRA_SLABS_2025.map((row) => (
                      <tr key={row.stage} style={{ borderBottom: `1px solid ${C.border}`, background: row.stage % 2 === 0 ? "rgba(255,255,255,0.015)" : "transparent" }}>
                        <td style={{ padding: "8px 10px", fontWeight: 700, color: C.text }}>Stage {row.stage}</td>
                        <td style={{ padding: "8px 10px", color: C.muted }}>{row.dist}</td>
                        <td style={{ padding: "8px 10px", color: C.muted }}>{row.basic}</td>
                        <td style={{ padding: "8px 10px", color: C.muted }}>{row.gst}</td>
                        <td style={{ padding: "8px 10px", fontWeight: 800, color: "#3b82f6" }}>{row.adult}</td>
                        <td style={{ padding: "8px 10px", fontWeight: 600, color: C.text }}>{row.child}</td>
                        <td style={{ padding: "8px 10px", fontWeight: 700, color: C.accent }}>{row.senior}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 3: VAYU VAJRA AIRPORT NETWORK */}
          {guideTab === "vayuvajra" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div style={{ background: "rgba(245, 158, 11, 0.05)", border: "1px solid rgba(245, 158, 11, 0.2)", borderRadius: 12, padding: "10px 14px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, fontWeight: 800, color: "#f59e0b" }}>Vayu Vajra Kempegowda International Airport (KIA) Network</div>
                  <div style={{ fontSize: 11, color: C.muted }}>Official Frequency & Route Schedule w.e.f. 17.09.2026 • 21 Key City Corridors</div>
                </div>
                <div style={{ fontSize: 11, color: C.text, fontWeight: 700 }}>Fare: ₹150 – ₹310</div>
              </div>

              <div style={{ maxHeight: 360, overflowY: "auto", border: `1px solid ${C.border2}`, borderRadius: 12 }}>
                <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 11.5, textAlign: "left" }}>
                  <thead style={{ position: "sticky", top: 0, background: C.surface, zIndex: 1 }}>
                    <tr style={{ borderBottom: `1.5px solid ${C.border2}` }}>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>ROUTE</th>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>DESTINATION / ORIGIN</th>
                      <th style={{ padding: "10px 12px", color: C.muted, fontWeight: 800 }}>KEY VIA STOPS</th>
                      <th style={{ padding: "10px 12px", color: "#f59e0b", fontWeight: 800 }}>EST. TIME</th>
                    </tr>
                  </thead>
                  <tbody>
                    {VAYU_VAJRA_ROUTES_DATA.map((row) => (
                      <tr key={row.route} style={{ borderBottom: `1px solid ${C.border}` }}>
                        <td style={{ padding: "8px 12px", fontWeight: 800, color: "#f59e0b" }}>{row.route}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 700, color: C.text }}>{row.dest}</td>
                        <td style={{ padding: "8px 12px", color: C.muted, fontSize: 11 }}>{row.via}</td>
                        <td style={{ padding: "8px 12px", fontWeight: 700, color: C.accent }}>{row.time}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: PASSES & METRO */}
          {guideTab === "passes" && (
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ background: "rgba(245, 158, 11, 0.04)", border: "1px solid rgba(245, 158, 11, 0.15)", borderRadius: 16, padding: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 18 }}>🚍</span>
                  <span style={{ fontWeight: 900, fontSize: 14, color: "#f59e0b" }}>BMTC Commuter Passes</span>
                </div>
                
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                  <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.05)", borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>Ordinary Bus Passes</div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 4 }}>Daily Pass: ₹70</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.text, marginTop: 2 }}>Monthly Pass: ₹1,050</div>
                    <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4 }}>Valid on all non-AC blue and green buses across Bengaluru.</div>
                  </div>
                  <div style={{ background: "rgba(255, 255, 255, 0.02)", border: "1px solid rgba(255, 255, 255, 0.05)", borderRadius: 12, padding: 12 }}>
                    <div style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>AC Vajra Bus Passes</div>
                    <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 4 }}>Daily Pass: ₹120</div>
                    <div style={{ fontSize: 12, fontWeight: 700, color: C.text, marginTop: 2 }}>Monthly Pass: ₹1,500</div>
                    <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4 }}>Valid on all non-AC buses and AC Vajra service buses (excludes Vayu Vajra).</div>
                  </div>
                </div>

                <div style={{ fontSize: 11, color: C.muted, borderLeft: `2.5px solid #f59e0b`, paddingLeft: 10, marginTop: 12, lineHeight: 1.4 }}>
                  <strong>Note</strong>: A valid Government ID (Aadhaar, DL, Voter ID) or BMTC Identity Card must be shown to the conductor along with the pass during travel.
                </div>
              </div>

              <div style={{ background: "rgba(6, 182, 212, 0.04)", border: "1px solid rgba(6, 182, 212, 0.15)", borderRadius: 16, padding: 18 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 12 }}>
                  <span style={{ fontSize: 18 }}>🚇</span>
                  <span style={{ fontWeight: 900, fontSize: 14, color: "#06b6d4" }}>Namma Metro Smart Card (Varshik)</span>
                </div>
                
                <ul style={{ fontSize: 12, color: C.text, lineHeight: 1.6, paddingLeft: 20, margin: 0, display: "flex", flexDirection: "column", gap: 6 }}>
                  <li><strong>Discounted Fares</strong>: Smart card users enjoy a flat <strong>5% discount</strong> on all single-trip token fares.</li>
                  <li><strong>Minimum Balance</strong>: A minimum balance of <strong>₹50</strong> (stored on card) is required to enter the gates.</li>
                  <li><strong>Recharge Channels</strong>: Card top-ups can be done via Metro Station Ticket Counters, online portals, WhatsApp chat services, or the official Namma Metro mobile app.</li>
                  <li><strong>Validity</strong>: Smart cards are valid for 1 year from the last date of top-up.</li>
                </ul>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   SEARCH SAVED ROUTES MODAL
───────────────────────────────────────────────────────────── */
function SearchSavedRoutesModal({ savedRoutes, onSelect, onClose }) {
  const [filterQuery, setFilterQuery] = useState("");

  const filtered = (savedRoutes || []).filter(r => {
    const q = filterQuery.toLowerCase();
    return (
      (r.name && r.name.toLowerCase().includes(q)) ||
      (r.from && r.from.toLowerCase().includes(q)) ||
      (r.to && r.to.toLowerCase().includes(q))
    );
  });

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 24, width: 560, maxHeight: "70vh", padding: 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 16
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: C.text, margin: 0 }}>Search Saved Routes</h2>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Filter and select one of your saved journeys to start route lookup</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        <div style={{ position: "relative" }}>
          <input
            value={filterQuery}
            onChange={(e) => setFilterQuery(e.target.value)}
            placeholder="Type place name, origin or destination..."
            style={{
              width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`,
              borderRadius: 10, color: C.text, padding: "10px 14px",
              fontSize: 13, outline: "none", fontFamily: "inherit", boxSizing: "border-box"
            }}
          />
        </div>

        <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8, paddingRight: 4 }}>
          {filtered.length > 0 ? (
            filtered.map((r, i) => (
              <button
                key={r.id || i}
                onClick={() => {
                  onSelect(r.from, r.to);
                  onClose();
                }}
                style={{
                  textAlign: "left",
                  background: "rgba(255, 255, 255, 0.02)",
                  border: "1px solid rgba(255, 255, 255, 0.05)",
                  borderRadius: 16,
                  padding: "14px 16px",
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.background = C.accent + "12";
                  e.currentTarget.style.borderColor = C.accent + "44";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.background = "rgba(255, 255, 255, 0.02)";
                  e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.05)";
                }}
              >
                <div>
                  <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                    <span style={{ fontSize: 13, fontWeight: 900, color: C.text }}>{r.name || "Saved Journey"}</span>
                    {r.mode && (
                      <span style={{
                        background: (MC[r.mode]?.color || C.accent) + "18",
                        border: `1px solid ${(MC[r.mode]?.color || C.accent)}33`,
                        color: MC[r.mode]?.color || C.accent,
                        padding: "2px 6px", borderRadius: 6, fontSize: 9, fontWeight: 800, textTransform: "uppercase"
                      }}>
                        {r.mode}
                      </span>
                    )}
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                    {r.from.split("(")[0].trim()} → {r.to.split("(")[0].trim()}
                  </div>
                </div>
                <span style={{ fontSize: 16, color: C.muted }}>➜</span>
              </button>
            ))
          ) : (
            <div style={{ textAlign: "center", padding: "40px 10px", color: C.muted, fontSize: 12 }}>
              No saved routes match your filter.
            </div>
          )}
        </div>

      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   ROUTE LOOKUP FOR A JOURNEY MODAL
───────────────────────────────────────────────────────────── */
function RouteLookupJourneyModal({ stops, onSearch, onClose }) {
  const [localSrc, setLocalSrc] = useState("");
  const [localDst, setLocalDst] = useState("");

  const handleSearch = () => {
    if (!localSrc || !localDst) {
      alert("Please enter both a source and a destination.");
      return;
    }
    onSearch(localSrc, localDst);
    onClose();
  };

  return (
    <div style={{
      position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
      background: "rgba(8, 9, 15, 0.8)", backdropFilter: "blur(10px)",
      display: "flex", alignItems: "center", justifyContent: "center",
      zIndex: 99999
    }} onClick={onClose}>
      <div style={{
        background: C.surface, border: `1px solid ${C.border}`,
        borderRadius: 24, width: 520, padding: 26,
        boxShadow: "0 25px 50px -12px rgba(0,0,0,0.5)",
        display: "flex", flexDirection: "column", gap: 18
      }} onClick={(e) => e.stopPropagation()}>
        
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <div>
            <h2 style={{ fontSize: 18, fontWeight: 900, color: C.text, margin: 0 }}>Route Lookup for a Journey</h2>
            <p style={{ fontSize: 11.5, color: C.muted, margin: "2px 0 0 0" }}>Enter origin and destination to plan your route</p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 18 }}>✕</button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 14, position: "relative", zIndex: 10 }}>
          <div style={{ position: "relative" }}>
            <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>From (Source)</label>
            <StopInput
              value={localSrc}
              onChange={setLocalSrc}
              placeholder="Origin stop or area..."
              dot={C.green}
              options={stops?.all || []}
              showGps={true}
            />
          </div>
          <div style={{ position: "relative" }}>
            <label style={{ fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase" }}>To (Destination)</label>
            <StopInput
              value={localDst}
              onChange={setLocalDst}
              placeholder="Destination stop or area..."
              dot={C.red}
              options={stops?.all || []}
            />
          </div>
        </div>

        <button
          onClick={handleSearch}
          style={{
            background: C.accent, color: "white", border: "none",
            borderRadius: 12, padding: "12px", fontSize: 13,
            fontWeight: 700, cursor: "pointer", fontFamily: "inherit"
          }}
        >
          🔍 Look up Route
        </button>

      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   TRAVEL GUIDE
───────────────────────────────────────────────────────────── */
function TravelGuide({ guide, color, activeSegmentIndex = null, setActiveSegmentIndex = () => { }, segments = null, setMapView = () => { } }) {
  if (!guide || guide.length === 0) return null;

  // Helper to map a guide step to a segment index
  const getSegIdx = (step) => getSegmentIndexForGuideStep(step, guide, segments);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
      {guide.map((step, i) => {
        const segIdx = getSegIdx(step);
        const isActive = segIdx !== null && activeSegmentIndex === segIdx;

        return (
          <div
            key={i}
            onClick={() => {
              if (segIdx !== null) {
                setActiveSegmentIndex(segIdx);
                setMapView("gmap");
              }
            }}
            style={{
              display: "flex",
              gap: 12,
              cursor: segIdx !== null ? "pointer" : "default",
              padding: "8px 10px",
              borderRadius: 10,
              background: isActive ? `${color}15` : "transparent",
              border: `1.5px solid ${isActive ? `${color}35` : "transparent"}`,
              transition: "all 0.2s"
            }}
            onMouseEnter={e => {
              if (segIdx !== null && !isActive) {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.03)";
              }
            }}
            onMouseLeave={e => {
              if (segIdx !== null && !isActive) {
                e.currentTarget.style.background = "transparent";
              }
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", alignItems: "center", width: 34 }}>
              <div style={{
                width: 34,
                height: 34,
                borderRadius: 10,
                background: isActive ? `${color}33` : color + "20",
                border: `1.5px solid ${isActive ? color : `${color}44`}`,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                boxShadow: isActive ? `0 0 10px ${color}33` : "none",
                transition: "all 0.2s"
              }}>
                <Ic n={step.icon || "arrow"} s={15} c={isActive ? "#fff" : color} />
              </div>
              {i < guide.length - 1 && <div style={{ width: 1.5, flex: 1, background: color + "25", minHeight: 18, margin: "4px 0" }} />}
            </div>
            <div style={{ flex: 1, paddingBottom: i < guide.length - 1 ? 14 : 0 }}>
              <div style={{ fontWeight: isActive ? 700 : 600, fontSize: 13, color: isActive ? "#fff" : C.text }}>{step.text}</div>
              <div style={{ display: "flex", gap: 10, marginTop: 2, flexWrap: "wrap", alignItems: "center" }}>
                {step.duration && <span style={{ fontSize: 11, color: C.muted }}>{step.duration}</span>}
                {step.detail && <span style={{ fontSize: 11, color }}>{step.detail}</span>}
                {step.nav_url && (
                  <button
                    onClick={e => {
                      e.stopPropagation();
                      if (segIdx !== null) {
                        setActiveSegmentIndex(segIdx);
                        setMapView("gmap");
                      }
                    }}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 4,
                      background: isActive ? color : C.accent + "18",
                      color: isActive ? "#fff" : C.accent,
                      border: `1px solid ${isActive ? color : `${C.accent}44`}`,
                      borderRadius: 6,
                      padding: "2px 8px",
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: "pointer",
                      transition: "all 0.15s",
                      fontFamily: "inherit"
                    }}
                    onMouseEnter={e => {
                      if (!isActive) {
                        e.currentTarget.style.background = C.accent;
                        e.currentTarget.style.color = "#fff";
                      }
                    }}
                    onMouseLeave={e => {
                      if (!isActive) {
                        e.currentTarget.style.background = C.accent + "18";
                        e.currentTarget.style.color = C.accent;
                      }
                    }}
                  >
                    <Ic n="gps" s={10} /> {isActive ? "Navigating..." : "Navigate"}
                  </button>
                )}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   SEE ALL BUSES PANEL
───────────────────────────────────────────────────────────── */
function isVajraBus(routeName) {
  // Match routes with AC, V- prefix, VAJRA or VOLVO anywhere in name
  const r = (routeName || "").toUpperCase();
  return r.includes("AC") || r.startsWith("V-") || r.includes("VAJRA") || r.includes("VOLVO");
}

function AllBusesPanel({ src, dst, time, onClose, onSelectBus, fullPage = false, isMobile = false }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all"); // all | direct | transfer | vajra
  const [expandedId, setExpandedId] = useState(null);

  useEffect(() => {
    let active = true;
    const fetchBuses = (initial = false) => {
      if (initial) {
        setLoading(true);
        setData(null);
      }
      apiAllBuses(src.toLowerCase(), dst.toLowerCase(), time)
        .then((d) => { if (active) setData(d); })
        .catch(() => { if (active && initial) setData({ direct: [], transfer: [] }); })
        .finally(() => { if (active && initial) setLoading(false); });
    };
    fetchBuses(true);
    const id = setInterval(() => fetchBuses(false), 20000);
    return () => { active = false; clearInterval(id); };
  }, [src, dst, time]);

  const toggleExpand = (id) => setExpandedId(expandedId === id ? null : id);

  const direct = data?.direct || [];
  const transfer = data?.transfer || [];

  const directVajraAvailable = direct.some(b => isVajraBus(b.route));
  const transferVajraAvailable = transfer.some(opt => opt.buses?.some(isVajraBus) || opt.segment_details?.some(s => isVajraBus(s.route)));

  const filteredDirect = filter === "vajra"
    ? direct.filter(b => isVajraBus(b.route))
    : (filter === "direct" || filter === "all") ? direct : [];
  const filteredXfer = filter === "vajra"
    ? transfer.filter(opt => opt.buses?.some(isVajraBus) || opt.segment_details?.some(s => isVajraBus(s.route)))
    : (filter === "transfer" || filter === "all") ? transfer : [];

  // Build quick bus number summary
  const allBusNums = [
    ...direct.map(b => b.route),
    ...transfer.flatMap(opt => opt.buses || []),
  ];
  const uniqueBusNums = [...new Set(allBusNums)].slice(0, 18);

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20, marginTop: 16 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 14 }}>
        <div>
          <div style={{ fontWeight: 800, fontSize: 15, color: C.text }}>All BMTC Buses</div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>{formatPlaceName(src, "Current Origin")} → {formatPlaceName(dst, "Destination")}</div>
        </div>
        <button onClick={onClose} style={{
          background: "none", border: `1px solid ${C.border2}`, borderRadius: 8,
          padding: "5px 12px", color: C.muted, cursor: "pointer", fontFamily: "inherit",
          fontSize: 12, flexShrink: 0, marginLeft: 12,
        }}>✕ Close</button>
      </div>

      {/* Quick bus numbers summary */}
      {!loading && data?.live_tracking?.nearest_approaching_bus && (() => {
        const rec = data.live_tracking.nearest_approaching_bus;
        const planRoute = rec.matched_plan_route || rec.route_short_name;
        const matchingBusObj = direct.find(d => d.route === planRoute);
        return (
          <div style={{
            background: "linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(6, 182, 212, 0.08))",
            border: "1.5px solid rgba(16, 185, 129, 0.45)",
            borderRadius: 12,
            padding: "11px 14px",
            marginBottom: 12,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            flexWrap: "wrap",
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                width: 10, height: 10, borderRadius: "50%", background: "#10b981",
                boxShadow: "0 0 0 4px rgba(16, 185, 129, 0.25)",
                animation: "livePulse 1.6s infinite", flexShrink: 0,
              }} />
              <div>
                <div style={{ fontSize: 10, fontWeight: 800, color: "#10b981", letterSpacing: "0.06em" }}>
                  RECOMMENDED NEAREST LIVE BUS
                </div>
                <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 2 }}>
                  Bus {planRoute} · <span style={{ color: "#10b981" }}>{rec.eta_minutes != null ? `${rec.eta_minutes} min away` : "Active"}</span>
                  {rec.vehicle_label ? <span style={{ fontSize: 11, color: C.muted, fontWeight: 700 }}> ({rec.vehicle_label})</span> : null}
                </div>
                <div style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>
                  {rec.stops_away != null ? `${rec.stops_away} stops away` : (rec.distance_to_board_km != null ? `${rec.distance_to_board_km} km from stop` : "Approaching")}
                  {rec.current_stop_name ? ` · Currently near ${rec.current_stop_name}` : ""}
                </div>
              </div>
            </div>
            <button
              onClick={() => onSelectBus?.(planRoute, matchingBusObj)}
              style={{
                background: "#10b981", color: "#fff", border: "none",
                borderRadius: 8, padding: "7px 12px", fontSize: 11, fontWeight: 800,
                cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
              }}
            >Track &amp; Select →</button>
          </div>
        );
      })()}

      {/* Quick bus numbers summary */}
      {!loading && uniqueBusNums.length > 0 && (
        <div style={{
          background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10,
          padding: "10px 12px", marginBottom: 14,
        }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: "0.06em", marginBottom: 8 }}>POSSIBLE BUS NUMBERS (CLICK TO SELECT)</div>
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {uniqueBusNums.map(rn => (
              <span key={rn}
                onClick={() => onSelectBus?.(rn)}
                title={`Select bus ${rn}`}
                style={{
                  background: isVajraBus(rn) ? C.accent + "22" : MC.bmtc.color + "18",
                  color: isVajraBus(rn) ? C.accent : MC.bmtc.color,
                  border: `1px solid ${isVajraBus(rn) ? C.accent : MC.bmtc.color}44`,
                  borderRadius: 6, padding: "3px 8px", fontSize: 11, fontWeight: 700,
                  cursor: "pointer", display: "inline-flex", alignItems: "center", gap: 3,
                }}>{rn} <span style={{ fontSize: 9 }}>✓</span></span>
            ))}
          </div>
        </div>
      )}

      {/* Filter tabs — Segmented control style */}
      <div style={{
        display: "flex", background: C.surface, borderRadius: 12,
        padding: 4, gap: 4, marginBottom: 14, border: `1px solid ${C.border2}`,
      }}>
        {[
          { k: "all", l: `All (${direct.length + transfer.length})` },
          { k: "direct", l: `Direct (${direct.length})` },
          { k: "transfer", l: `Transfer (${transfer.length})` },
          { k: "vajra", l: "Vajra / AC" },
        ].map(f => (
          <button key={f.k}
            onClick={() => { setFilter(f.k); setExpandedId(null); }}
            style={{
              flex: 1,
              background: filter === f.k ? C.card : "transparent",
              border: "none",
              boxShadow: filter === f.k ? "0 2px 8px #00000030" : "none",
              borderRadius: 8, padding: "8px 4px", fontSize: 11, fontWeight: 700,
              color: filter === f.k ? MC.bmtc.color : C.muted,
              cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap",
              transition: "all 0.15s",
            }}>{f.l}</button>
        ))}
      </div>

      {loading && (
        <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "20px 0", color: C.muted }}>
          <div style={{ width: 16, height: 16, borderRadius: "50%", border: `2px solid ${MC.bmtc.color}`, borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
          Finding all buses…
        </div>
      )}

      {/* Vajra availability notice */}
      {!loading && filter === "vajra" && (
        <div style={{ marginBottom: 12 }}>
          {!directVajraAvailable && (
            <div style={{
              background: C.red + "18", border: `1px solid ${C.red}33`, borderRadius: 10,
              padding: "9px 12px", color: C.red, fontSize: 12, display: "flex",
              alignItems: "center", gap: 8, marginBottom: transferVajraAvailable ? 8 : 0,
            }}>
              <Ic n="alert" s={13} c={C.red} />
              <span>No direct Vajra / AC bus for this route.</span>
            </div>
          )}
          {transferVajraAvailable && !directVajraAvailable && (
            <div style={{
              background: C.accent + "11", border: `1px solid ${C.accent}33`, borderRadius: 10,
              padding: "9px 12px", color: C.accent, fontSize: 12, display: "flex",
              alignItems: "center", gap: 8,
            }}>
              <Ic n="info" s={13} c={C.accent} />
              <span>Vajra / AC available on partial segments (see transfer options below).</span>
            </div>
          )}
        </div>
      )}

      <div style={{
        display: "grid",
        gridTemplateColumns: (fullPage && !isMobile && filteredDirect.length > 0 && filteredXfer.length > 0)
          ? "minmax(0, 1fr) minmax(0, 1fr)"
          : "1fr",
        gap: 16,
        alignItems: "start",
      }}>
      {/* DIRECT BUSES */}
      {!loading && filteredDirect.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", marginBottom: 8 }}>DIRECT BUSES</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {filteredDirect.map((b, i) => {
              const expId = `d-${i}`;
              const isExp = expandedId === expId;
              const hasToll = b.has_toll || b.toll > 0;
              const isVajra = isVajraBus(b.route);
              return (
                <div key={i} style={{
                  background: C.surface, borderRadius: 10,
                  border: `1px solid ${isExp ? MC.bmtc.color + "66" : C.border}`,
                  overflow: "hidden", transition: "border-color 0.15s",
                }}>
                  {/* Summary row */}
                  <div style={{ display: "flex", alignItems: "center", width: "100%" }}>
                    <button onClick={() => toggleExpand(expId)} style={{
                      display: "flex", alignItems: "center", gap: 10, background: "none",
                      border: "none", padding: "11px 14px", flex: 1,
                      cursor: "pointer", textAlign: "left", fontFamily: "inherit",
                    }}>
                      <Pill color={isVajra ? C.accent : MC.bmtc.color}>{b.route}</Pill>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, color: C.muted }}>{b.stop_count} stops</div>
                        {b.live_eta_minutes != null && (
                          <div style={{ display: "flex", alignItems: "center", gap: 5, marginTop: 2, flexWrap: "wrap" }}>
                            <span style={{
                              display: "inline-flex", alignItems: "center", gap: 4,
                              background: "rgba(16, 185, 129, 0.14)", color: "#10b981",
                              border: "1px solid rgba(16, 185, 129, 0.35)",
                              borderRadius: 999, padding: "1px 6px", fontSize: 9.5, fontWeight: 800,
                            }}>
                              <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#10b981" }} />
                              LIVE {b.live_eta_minutes}m {b.live_vehicle ? `· ${b.live_vehicle}` : ""}
                            </span>
                            {b.is_best_live && (
                              <span style={{
                                background: "rgba(245, 158, 11, 0.15)", color: "#f59e0b",
                                borderRadius: 4, padding: "1px 5px", fontSize: 9, fontWeight: 800,
                              }}>⚡ FASTEST</span>
                            )}
                          </div>
                        )}
                      </div>
                      <span style={{
                        fontSize: 9.5, fontWeight: 800, borderRadius: 6, padding: "2px 6px", marginRight: 4,
                        background: (b.trips || 0) >= 20 ? "rgba(16, 185, 129, 0.14)" : "rgba(245, 158, 11, 0.14)",
                        color: (b.trips || 0) >= 20 ? "#10b981" : "#f59e0b",
                        border: `1px solid ${(b.trips || 0) >= 20 ? "rgba(16, 185, 129, 0.35)" : "rgba(245, 158, 11, 0.35)"}`,
                      }}>
                        {(b.trips || 0) >= 20 ? `⚡ Frequent · ${b.trips}/day` : `Low Freq · ${b.trips || 0}/day`}
                      </span>
                      {b.fare !== undefined && <div style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>₹{b.fare}</div>}
                      {b.departure && (
                        <div style={{ fontSize: 11, color: C.muted, marginLeft: 6, display: "flex", alignItems: "center", gap: 4 }}>
                          <span>{b.departure}</span>
                          {b.waiting_time !== undefined && b.waiting_time !== null && (
                            <span style={{ background: C.yellow + "22", color: C.yellow, border: `1px solid ${C.yellow}33`, borderRadius: 4, padding: "1px 4px", fontSize: 9, fontWeight: 700 }}>
                              {calculateLiveCountdown(b.departure, time) ?? b.waiting_time}m wait
                            </span>
                          )}
                        </div>
                      )}
                      <div style={{
                        transform: isExp ? "rotate(180deg)" : "none",
                        transition: "transform 0.2s", color: C.muted, marginLeft: 6, flexShrink: 0,
                      }}><Ic n="chevron" s={14} /></div>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onSelectBus?.(b.route, b); }}
                      title={`Select Bus ${b.route}`}
                      style={{
                        background: MC.bmtc.color, color: "#fff", border: "none",
                        borderRadius: 6, padding: "6px 12px", fontSize: 11, fontWeight: 700,
                        cursor: "pointer", fontFamily: "inherit", marginRight: 12,
                        display: "flex", alignItems: "center", gap: 4, flexShrink: 0,
                      }}>
                      ✓ Select
                    </button>
                  </div>

                  {/* Expanded detail */}
                  {isExp && (
                    <div style={{ padding: "0 14px 14px", borderTop: `1px solid ${C.border}`, paddingTop: 12 }}>
                      {/* Timing row */}
                      <div style={{
                        display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8,
                        background: C.card, borderRadius: 8, padding: "10px 12px", marginBottom: 10,
                      }}>
                        {[
                          ["Duration", b.duration || b.total_time ? `${b.duration || b.total_time} min` : "--"],
                          ["Distance", b.distance !== undefined && b.distance !== null ? `${b.distance} km` : "--"],
                          ["Departure", b.departure || "--"],
                          ["Arrival", b.arrival || "--"],
                        ].map(([lbl, val]) => (
                          <div key={lbl}>
                            <div style={{ fontSize: 10, color: C.muted, marginBottom: 2 }}>{lbl}</div>
                            <div style={{ fontSize: 13, fontWeight: 700, color: C.text }}>{val}</div>
                          </div>
                        ))}
                      </div>

                      {/* Fare breakdown */}
                      <div style={{
                        background: C.card, borderRadius: 8, padding: "8px 12px", fontSize: 12, marginBottom: 10,
                      }}>
                        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                          <span style={{ color: C.muted }}>Base Ticket ({b.fare_category || (isVajra ? "Vajra/AC" : "Ordinary")})</span>
                          <span style={{ color: C.text }}>₹{b.base_fare ?? b.fare}</span>
                        </div>
                        {hasToll && (
                          <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                            <span style={{ color: C.yellow }}>Toll (NICE/ELC)</span>
                            <span style={{ color: C.yellow }}>+₹{b.toll}</span>
                          </div>
                        )}
                        <div style={{ display: "flex", justifyContent: "space-between", fontWeight: 800, paddingTop: 5, borderTop: `1px dashed ${C.border}`, color: MC.bmtc.color }}>
                          <span>Total</span><span>₹{b.fare}</span>
                        </div>
                      </div>

                      {/* Alternative bus numbers */}
                      {b.other_buses?.length > 0 && (
                        <div style={{ marginBottom: 10 }}>
                          <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, marginBottom: 5, letterSpacing: "0.04em" }}>ALSO RUNS THIS ROUTE (CLICK TO SELECT)</div>
                          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
                            {b.other_buses.map(ob => (
                              <span key={ob}
                                onClick={() => onSelectBus?.(ob)}
                                style={{
                                  background: C.dim, color: C.text,
                                  padding: "2px 7px", borderRadius: 5, fontSize: 10, fontWeight: 600,
                                  cursor: "pointer", border: `1px solid ${C.border}`,
                                }}>{ob} ✓</span>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Stop timeline */}
                      <div>
                        <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", marginBottom: 6 }}>STOPS</div>
                        <StopTimeline stops={b.stops || []} color={isVajra ? C.accent : MC.bmtc.color} />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* WITH TRANSFERS */}
      {!loading && filteredXfer.length > 0 && (
        <div>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", marginBottom: 8 }}>WITH TRANSFERS</div>
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            {filteredXfer.map((opt, i) => {
              const expId = `t-${i}`;
              const isExp = expandedId === expId;
              const vajraLegs = (opt.segment_details || []).filter(s => isVajraBus(s.route));
              const containsVajra = vajraLegs.length > 0;

              return (
                <div key={i} style={{
                  background: C.surface, borderRadius: 10,
                  border: `1px solid ${isExp ? MC.bmtc.color + "66" : C.border}`,
                  overflow: "hidden", transition: "border-color 0.15s",
                }}>
                  {/* Summary row */}
                  <div style={{ display: "flex", alignItems: "center", width: "100%", paddingRight: 10 }}>
                    <button onClick={() => toggleExpand(expId)} style={{
                      display: "flex", flexDirection: "column", background: "none", border: "none",
                      padding: "11px 14px", flex: 1, cursor: "pointer",
                      textAlign: "left", fontFamily: "inherit",
                    }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 5, flexWrap: "wrap", width: "100%" }}>
                        {opt.buses.map((b, j) => (
                          <span key={j} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                            <Pill color={isVajraBus(b) ? C.accent : MC.bmtc.color} small>{b}</Pill>
                            {j < opt.buses.length - 1 && <span style={{ color: C.muted, fontSize: 11, fontWeight: 700 }}>→</span>}
                          </span>
                        ))}
                        {containsVajra && (
                          <span style={{
                            fontSize: 9, background: C.accent + "22", color: C.accent,
                            border: `1px solid ${C.accent}44`, borderRadius: 4,
                            padding: "1px 5px", fontWeight: 800,
                          }}>VAJRA</span>
                        )}
                        <div style={{
                          marginLeft: "auto", transform: isExp ? "rotate(180deg)" : "none",
                          transition: "transform 0.2s", color: C.muted, flexShrink: 0,
                        }}><Ic n="chevron" s={14} /></div>
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", width: "100%", marginTop: 5, fontSize: 11, color: C.muted, alignItems: "center" }}>
                        <span style={{ display: "flex", alignItems: "center", gap: 6 }}>
                          {opt.transfers} transfer{opt.transfers !== 1 ? "s" : ""} · {opt.total_time} min · {opt.distance} km
                          {opt.waiting_time !== undefined && opt.waiting_time !== null && (
                            <span style={{ background: C.yellow + "22", color: C.yellow, border: `1px solid ${C.yellow}33`, borderRadius: 4, padding: "1px 4px", fontSize: 9, fontWeight: 700 }}>
                              {opt.waiting_time}m wait
                            </span>
                          )}
                        </span>
                        <strong style={{ color: C.text, fontSize: 12 }}>₹{opt.total_fare}</strong>
                      </div>
                    </button>
                    <button
                      onClick={(e) => { e.stopPropagation(); onSelectBus?.(opt.buses[0], opt); }}
                      title={`Select Bus ${opt.buses.join(" ➔ ")}`}
                      style={{
                        background: MC.bmtc.color, color: "#fff", border: "none",
                        borderRadius: 6, padding: "6px 12px", fontSize: 11, fontWeight: 700,
                        cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
                      }}>
                      ✓ Select
                    </button>
                  </div>

                  {/* Expanded legs */}
                  {isExp && (
                    <div style={{ borderTop: `1px solid ${C.border}`, padding: "12px 14px" }}>
                      {containsVajra && (
                        <div style={{
                          background: C.accent + "11", borderLeft: `3px solid ${C.accent}`,
                          padding: "8px 10px", borderRadius: 4, marginBottom: 10,
                        }}>
                          {vajraLegs.map((seg, idx) => (
                            <div key={idx} style={{ fontSize: 11, color: C.accent, fontWeight: 600 }}>
                              ✨ Vajra: {formatPlaceName(seg.from)} → {formatPlaceName(seg.to)} ({seg.route})
                            </div>
                          ))}
                        </div>
                      )}

                      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                        {(opt.segment_details || []).map((seg, idx) => {
                          const hasToll = seg.has_toll || seg.toll > 0;
                          const isSegVajra = isVajraBus(seg.route);
                          return (
                            <div key={idx} style={{
                              background: C.card, borderRadius: 8,
                              border: `1px solid ${isSegVajra ? C.accent + "44" : C.border}`,
                              padding: 10,
                            }}>
                              {/* Leg header */}
                              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                                <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                                  <span style={{
                                    fontSize: 10, background: C.dim, color: C.muted,
                                    borderRadius: 4, padding: "2px 6px", fontWeight: 700,
                                  }}>LEG {idx + 1}</span>
                                  <Pill color={isSegVajra ? C.accent : MC.bmtc.color} small>{seg.route}</Pill>
                                </div>
                                <span style={{ fontSize: 13, color: C.text, fontWeight: 700 }}>₹{seg.fare}</span>
                              </div>

                              {/* Board / Alight / Time */}
                              <div style={{
                                display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4,
                                fontSize: 11, marginBottom: 8,
                              }}>
                                <div><span style={{ color: C.muted }}>Board</span><br /><strong style={{ color: C.text }}>{formatPlaceName(seg.from)}</strong></div>
                                <div><span style={{ color: C.muted }}>Alight</span><br /><strong style={{ color: C.text }}>{formatPlaceName(seg.to)}</strong></div>
                                <div><span style={{ color: C.muted }}>Duration</span><br /><strong style={{ color: C.text }}>{seg.duration} min</strong></div>
                                <div><span style={{ color: C.muted }}>Time</span><br /><strong style={{ color: C.text }}>{seg.departure} – {seg.arrival}</strong></div>
                              </div>

                              {/* Fare */}
                              <div style={{
                                background: C.surface, borderRadius: 5, padding: "5px 8px",
                                fontSize: 11, marginBottom: 8,
                              }}>
                                <div style={{ display: "flex", justifyContent: "space-between" }}>
                                  <span style={{ color: C.muted }}>{seg.fare_category || (isSegVajra ? "Vajra" : "Ordinary")}</span>
                                  <span style={{ color: C.text }}>₹{seg.base_fare ?? seg.fare}</span>
                                </div>
                                {hasToll && (
                                  <div style={{ display: "flex", justifyContent: "space-between", marginTop: 2 }}>
                                    <span style={{ color: C.yellow }}>Toll</span>
                                    <span style={{ color: C.yellow }}>+₹{seg.toll}</span>
                                  </div>
                                )}
                              </div>

                              {/* Other buses */}
                              {seg.other_buses?.length > 0 && (
                                <div style={{ marginBottom: 8 }}>
                                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, marginBottom: 4, letterSpacing: "0.04em" }}>ALTERNATIVE BUSES</div>
                                  <div style={{ display: "flex", gap: 4, flexWrap: "wrap" }}>
                                    {seg.other_buses.map(ob => (
                                      <span key={ob} style={{
                                        background: C.dim, color: C.text,
                                        padding: "1px 5px", borderRadius: 4, fontSize: 9, fontWeight: 600,
                                      }}>{ob}</span>
                                    ))}
                                  </div>
                                </div>
                              )}

                              {/* Stops */}
                              <div style={{ borderTop: `1px solid ${C.border}`, paddingTop: 6 }}>
                                <StopTimeline stops={seg.stops || []} color={isSegVajra ? C.accent : MC.bmtc.color} />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}
      </div>

      {!loading && filteredDirect.length === 0 && filteredXfer.length === 0 && (
        <div style={{ textAlign: "center", padding: "30px 0", color: C.muted, fontSize: 13 }}>
          {filter === "vajra" ? "No Vajra / AC buses found for this route." : "No buses found."}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   ROUTE SEARCH PANEL  (with autocomplete)
───────────────────────────────────────────────────────────── */
function RouteSearchPanel({ onClose } = {}) {
  const [activeMode, setActiveMode] = useState("bmtc"); // "bmtc" | "metro"
  const [query, setQuery] = useState("");
  const [suggestions, setSuggestions] = useState([]);
  const [showDrop, setShowDrop] = useState(false);
  const [result, setResult] = useState(null);
  const [direction, setDirection] = useState("forward"); // forward | return
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const debounceRef = useRef(null);

  // Debounced autocomplete
  const fetchSuggestions = useCallback((q) => {
    clearTimeout(debounceRef.current);
    if (!q.trim()) { setSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      const list = await apiRouteSuggestions(q);
      setSuggestions(list);
    }, 200);
  }, []);

  const handleQueryChange = (val) => {
    setQuery(val);
    setShowDrop(true);
    fetchSuggestions(val);
  };

  const selectSuggestion = (r) => {
    setQuery(r);
    setSuggestions([]);
    setShowDrop(false);
    doSearch(r);
  };

  const doSearch = async (q) => {
    const term = (q || query).trim();
    if (!term) return;
    setLoading(true); setError(null); setResult(null); setShowDrop(false);
    setDirection("forward");
    try {
      const d = await apiRouteSearch(term);
      setResult(d);
    } catch { setError(`Route "${term}" not found.`); }
    finally { setLoading(false); }
  };

  const metroLines = [
    { name: "Purple Line", color: "#800080", route: "Whitefield (Kadugodi) ↔ Challaghatta", stations: 37 },
    { name: "Green Line", color: "#008000", route: "Silk Institute ↔ Nagasandra / Madavara", stations: 32 },
    { name: "Yellow Line", color: "#EAB308", route: "R.V. Road ↔ Bommasandra", stations: 16 },
    { name: "Pink Line", color: "#EC4899", route: "Kalena Agrahara ↔ Tavarekere (6 Open · Elevated)", stations: 6 },
  ];

  const visibleSuggestions = showDrop && suggestions.length > 0
    ? suggestions.filter(s => s.toUpperCase() !== query.toUpperCase()).slice(0, 10)
    : [];

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 20, position: "relative" }}>
      {onClose && (
        <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
      )}
      <div style={{ fontWeight: 800, fontSize: 15, color: C.text, marginBottom: 14, display: "flex", alignItems: "center", gap: 8 }}>
        <Ic n="route" s={16} c={C.accent} /> Route & Station Lookup
      </div>

      {/* Mode Selector Buttons */}
      <div style={{ display: "flex", gap: 10, marginBottom: 16 }}>
        <button
          onClick={() => { setActiveMode("bmtc"); setResult(null); setError(null); setQuery(""); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "bmtc" ? MC.bmtc.color : C.surface,
            color: activeMode === "bmtc" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "bmtc" ? MC.bmtc.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚌 BMTC Bus Route Lookup
        </button>
        <button
          onClick={() => { setActiveMode("metro"); setResult(null); setError(null); setQuery(""); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "metro" ? MC.metro.color : C.surface,
            color: activeMode === "metro" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "metro" ? MC.metro.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚇 Namma Metro Lines
        </button>
      </div>

      {activeMode === "bmtc" ? (
        /* Search input with dropdown for BMTC Bus */
        <div style={{ position: "relative", marginBottom: 14 }}>
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={query}
              onChange={e => handleQueryChange(e.target.value)}
              onFocus={() => { setShowDrop(true); if (query) fetchSuggestions(query); }}
              onBlur={() => setTimeout(() => setShowDrop(false), 160)}
              onKeyDown={e => { if (e.key === "Enter") doSearch(); if (e.key === "Escape") setShowDrop(false); }}
              placeholder="Type bus/route number, e.g. 500D, 335E, KIA-8, 360-K…"
              style={{
                flex: 1, background: C.surface, border: `1.5px solid ${C.border2}`,
                borderRadius: 10, color: C.text, padding: "11px 14px",
                fontSize: 13, outline: "none", fontFamily: "inherit",
              }}
            />
            <button
              onClick={() => doSearch()}
              disabled={loading}
              style={{
                background: MC.bmtc.color, border: "none", borderRadius: 10,
                padding: "11px 18px", color: "white", fontWeight: 700,
                cursor: loading ? "wait" : "pointer", fontFamily: "inherit",
                fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0,
              }}>
              {loading
                ? <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid white", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
                : <Ic n="search" s={14} c="white" />
              }
              Search Route
            </button>
            {(result || error) && (
              <button
                onClick={() => { setResult(null); setError(null); setQuery(""); setSuggestions([]); }}
                style={{
                  background: "none", border: `1px solid ${C.border2}`, borderRadius: 10,
                  padding: "11px 13px", color: C.muted, cursor: "pointer", fontFamily: "inherit", flexShrink: 0,
                }}>✕</button>
            )}
          </div>

          {/* Dropdown suggestions */}
          {visibleSuggestions.length > 0 && (
            <div style={{
              position: "absolute", top: "calc(100% + 4px)", left: 0,
              right: 0, background: C.card, border: `1px solid ${C.border2}`,
              borderRadius: 10, zIndex: 300, boxShadow: "0 16px 48px #00000099",
              maxHeight: 260, overflowY: "auto",
            }}>
              {visibleSuggestions.map(r => (
                <div
                  key={r}
                  onMouseDown={() => selectSuggestion(r)}
                  style={{
                    padding: "10px 14px", cursor: "pointer", fontSize: 13,
                    color: C.text, borderBottom: `1px solid ${C.border}`,
                    display: "flex", alignItems: "center", gap: 10,
                  }}
                  onMouseEnter={e => e.currentTarget.style.background = C.surface}
                  onMouseLeave={e => e.currentTarget.style.background = "transparent"}
                >
                  <Pill color={isVajraBus(r) ? C.accent : MC.bmtc.color} small>{r}</Pill>
                  {isVajraBus(r) && <span style={{ fontSize: 10, color: C.accent, fontWeight: 700 }}>VAJRA/AC</span>}
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* Namma Metro 3 Line Buttons */
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 8, letterSpacing: "0.05em" }}>
            SELECT A NAMMA METRO LINE TO VIEW ALL STATIONS & ROUTE:
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 10 }}>
            {metroLines.map(line => (
              <button
                key={line.name}
                onClick={() => { setQuery(line.name); doSearch(line.name); }}
                style={{
                  background: result?.route === line.name ? line.color + "18" : C.surface,
                  border: `2px solid ${line.color}`,
                  borderRadius: 12, padding: "12px 14px", textAlign: "left",
                  cursor: "pointer", fontFamily: "inherit", transition: "all 0.15s"
                }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
                  <span style={{ fontWeight: 800, fontSize: 13, color: line.color }}>{line.name}</span>
                  <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 6px", borderRadius: 8, background: line.color + "25", color: line.color }}>
                    {line.stations} Stations
                  </span>
                </div>
                <div style={{ fontSize: 11, color: C.muted }}>{line.route}</div>
              </button>
            ))}
          </div>
        </div>
      )}

      {error && (
        <div style={{
          color: C.red, fontSize: 12, background: C.red + "18",
          border: `1px solid ${C.red}33`, borderRadius: 8, padding: "8px 12px",
        }}>{error}</div>
      )}

      {result && (
        <div>
          {/* Route header */}
          <div style={{
            background: C.surface, borderRadius: 10, padding: "12px 14px",
            marginBottom: 12, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap",
          }}>
            <Pill color={result.type === "metro" ? (result.route.toLowerCase().includes("purple") ? "#800080" : result.route.toLowerCase().includes("yellow") ? "#EAB308" : result.route.toLowerCase().includes("pink") ? "#EC4899" : "#008000") : (isVajraBus(result.route) ? C.accent : MC.bmtc.color)}>{result.route}</Pill>
            <span style={{ fontSize: 12, color: C.muted }}>
              {direction === "forward" ? result.stop_count : (result.reverse_stops?.length || 0)} stops
            </span>
            {result.type !== "metro" && result.trips > 0 && (
              <span style={{ fontSize: 12, color: MC.bmtc.color, fontWeight: 700 }}>{result.trips} trips/day</span>
            )}
            {result.schedule?.departure && (
              <span style={{ fontSize: 12, color: C.muted }}>
                🕐 {result.schedule.departure} → {result.schedule.arrival}
              </span>
            )}
          </div>

          {/* Direction toggle if return stops are available */}
          {result.reverse_stops && result.reverse_stops.length > 0 && (
            <div style={{
              display: "flex", background: C.surface, borderRadius: 12,
              padding: 4, gap: 4, marginBottom: 12, border: `1px solid ${C.border2}`,
            }}>
              {[
                { k: "forward", l: "Outbound / Forward" },
                { k: "return", l: "Inbound / Return" },
              ].map(d => {
                const activeColor = result.type === "metro" ? (result.route.toLowerCase().includes("purple") ? "#800080" : result.route.toLowerCase().includes("yellow") ? "#EAB308" : result.route.toLowerCase().includes("pink") ? "#EC4899" : "#008000") : MC.bmtc.color;
                return (
                  <button key={d.k}
                    onClick={() => setDirection(d.k)}
                    style={{
                      flex: 1,
                      background: direction === d.k ? C.card : "transparent",
                      border: "none",
                      boxShadow: direction === d.k ? "0 2px 8px #00000030" : "none",
                      borderRadius: 8, padding: "8px 4px", fontSize: 11, fontWeight: 700,
                      color: direction === d.k ? activeColor : C.muted,
                      cursor: "pointer", fontFamily: "inherit",
                      transition: "all 0.15s",
                    }}>{d.l}</button>
                );
              })}
            </div>
          )}

          {/* Stops */}
          <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", marginBottom: 8 }}>
            ALL STOPS ({direction === "forward" ? "OUTBOUND" : "INBOUND"})
          </div>
          <div style={{ maxHeight: 320, overflowY: "auto", paddingRight: 4 }}>
            <StopTimeline
              stops={direction === "forward" ? (result.stops || []) : (result.reverse_stops || [])}
              color={result.type === "metro" ? (result.route.toLowerCase().includes("purple") ? "#800080" : result.route.toLowerCase().includes("yellow") ? "#EAB308" : result.route.toLowerCase().includes("pink") ? "#EC4899" : "#008000") : (isVajraBus(result.route) ? C.accent : MC.bmtc.color)}
            />
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   TIMETABLE PANEL
   Shows Namma Metro & GTFS Bus scheduled departures/timings
───────────────────────────────────────────────────────────── */
function TimetablePanel({ onClose, stops, src, dst }) {
  const [activeMode, setActiveMode] = useState("bmtc"); // "bmtc" | "metro"

  // BMTC Bus state
  const [bmtcRoute, setBmtcRoute] = useState("500D");
  const [bmtcStop, setBmtcStop] = useState(src || "Hebbal");
  const [bmtcRouteSuggestions, setBmtcRouteSuggestions] = useState([]);
  const [bmtcStopSuggestions, setBmtcStopSuggestions] = useState([]);
  const [bmtcRouteDrop, setBmtcRouteDrop] = useState(false);
  const [bmtcStopDrop, setBmtcStopDrop] = useState(false);
  const [bmtcResult, setBmtcResult] = useState(null);
  const [bmtcDirection, setBmtcDirection] = useState("outbound");
  const [bmtcLoading, setBmtcLoading] = useState(false);
  const [bmtcError, setBmtcError] = useState(null);

  // Metro state
  const [metroStation, setMetroStation] = useState(src || "Indiranagar");
  const [metroSuggestions, setMetroSuggestions] = useState([]);
  const [metroDrop, setMetroDrop] = useState(false);
  const [metroResult, setMetroResult] = useState(null);
  const [metroDirection, setMetroDirection] = useState("outbound");
  const [metroLoading, setMetroLoading] = useState(false);
  const [metroError, setMetroError] = useState(null);

  const debounceRef = useRef(null);

  // BMTC Route suggestions
  const fetchRouteSuggestions = useCallback((q) => {
    clearTimeout(debounceRef.current);
    if (!q.trim()) { setBmtcRouteSuggestions([]); return; }
    debounceRef.current = setTimeout(async () => {
      const list = await apiRouteSuggestions(q);
      setBmtcRouteSuggestions(list);
    }, 200);
  }, []);

  const handleRouteSearch = async (r, s) => {
    const routeVal = (r || bmtcRoute).trim();
    const stopVal = (s !== undefined ? s : bmtcStop).trim();
    if (!routeVal) return;

    setBmtcLoading(true); setBmtcError(null); setBmtcResult(null);
    setBmtcRouteDrop(false); setBmtcStopDrop(false);

    try {
      const res = await fetch(`${API_BASE}/api/bmtc/route-timetable?route=${encodeURIComponent(routeVal)}&stop=${encodeURIComponent(stopVal)}`);
      if (res.ok) {
        const d = await res.json();
        setBmtcResult(d);
      } else {
        setBmtcError(`Timetable not found for bus "${routeVal}".`);
      }
    } catch {
      setBmtcError("Failed to fetch BMTC timetable.");
    } finally {
      setBmtcLoading(false);
    }
  };

  const handleMetroSearch = async (st) => {
    const stationVal = (st || metroStation).trim();
    if (!stationVal) return;

    setMetroLoading(true); setMetroError(null); setMetroResult(null); setMetroDrop(false);

    try {
      const d = await apiMetroTimetable(stationVal);
      setMetroResult(d);
    } catch {
      setMetroError(`Failed to fetch Metro timetable for "${stationVal}".`);
    } finally {
      setMetroLoading(false);
    }
  };

  // Initial fetch on mount
  useEffect(() => {
    handleRouteSearch("500D", src || "Hebbal");
  }, []);

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 22, position: "relative", marginBottom: 16 }}>
      <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
      <div style={{ fontWeight: 800, fontSize: 18, color: C.text, display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        <Ic n="clock" s={18} c={C.accent} /> Transit Timetable
      </div>

      {/* MODE SELECTOR BUTTONS */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          onClick={() => { setActiveMode("bmtc"); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "bmtc" ? MC.bmtc.color : C.surface,
            color: activeMode === "bmtc" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "bmtc" ? MC.bmtc.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚌 BMTC Bus Timetable
        </button>
        <button
          onClick={() => { setActiveMode("metro"); if (!metroResult) handleMetroSearch("Indiranagar"); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "metro" ? MC.metro.color : C.surface,
            color: activeMode === "metro" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "metro" ? MC.metro.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚇 Namma Metro Timetable
        </button>
      </div>

      {activeMode === "bmtc" ? (
        /* BMTC BUS TIMETABLE FORM */
        <div>
          <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: 180, position: "relative" }}>
              <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>Bus / Route Number</label>
              <input
                value={bmtcRoute}
                onChange={e => { setBmtcRoute(e.target.value); setBmtcRouteDrop(true); fetchRouteSuggestions(e.target.value); }}
                onFocus={() => { setBmtcRouteDrop(true); if (bmtcRoute) fetchRouteSuggestions(bmtcRoute); }}
                onBlur={() => setTimeout(() => setBmtcRouteDrop(false), 160)}
                placeholder="e.g. 500D, 335E, KIA-8, 360-K"
                style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
              />
              {bmtcRouteDrop && bmtcRouteSuggestions.length > 0 && (
                <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
                  {bmtcRouteSuggestions.map(r => (
                    <div key={r} onMouseDown={() => { setBmtcRoute(r); setBmtcRouteDrop(false); handleRouteSearch(r, bmtcStop); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{r}</div>
                  ))}
                </div>
              )}
            </div>

            <div style={{ flex: 1, minWidth: 180, position: "relative" }}>
              <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>Bus Stop Name</label>
              <input
                value={bmtcStop}
                onChange={e => { setBmtcStop(e.target.value); setBmtcStopDrop(true); const matches = (stops?.bmtc || stops?.all || []).filter(s => s.toLowerCase().includes(e.target.value.toLowerCase())).slice(0, 10); setBmtcStopSuggestions(matches); }}
                onFocus={() => { setBmtcStopDrop(true); const matches = (stops?.bmtc || stops?.all || []).filter(s => s.toLowerCase().includes(bmtcStop.toLowerCase())).slice(0, 10); setBmtcStopSuggestions(matches); }}
                onBlur={() => setTimeout(() => setBmtcStopDrop(false), 160)}
                placeholder="e.g. Hebbal, Silk Board, Majestic"
                style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
              />
              {bmtcStopDrop && bmtcStopSuggestions.length > 0 && (
                <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
                  {bmtcStopSuggestions.map(s => (
                    <div key={s} onMouseDown={() => { setBmtcStop(s); setBmtcStopDrop(false); handleRouteSearch(bmtcRoute, s); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{s}</div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => handleRouteSearch()}
              disabled={bmtcLoading || !bmtcRoute.trim()}
              style={{ background: MC.bmtc.color, border: "none", borderRadius: 10, padding: "11px 20px", color: "white", fontWeight: 700, cursor: bmtcLoading ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              {bmtcLoading
                ? <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid white", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
                : <Ic n="search" s={14} c="white" />
              }
              Get Bus Timetable
            </button>
          </div>

          {bmtcError && <div style={{ fontSize: 12, color: C.red, marginBottom: 12 }}>{bmtcError}</div>}

          {bmtcResult && (() => {
            const bmtcDirs = Array.isArray(bmtcResult.directions) && bmtcResult.directions.length > 0 ? bmtcResult.directions : null;
            const activeDir = bmtcDirs ? (bmtcDirs.find(d => d.direction === bmtcDirection) || bmtcDirs[0]) : bmtcResult;
            const dirDepartures = activeDir?.departures || bmtcResult.departures || [];
            const dirTrips = activeDir?.total_trips ?? bmtcResult.total_trips ?? 0;
            const dirBoard = activeDir?.board_stop || bmtcResult.board_stop || bmtcStop;
            const dirTerminals = activeDir?.terminals || bmtcResult.terminals;
            const dirStops = activeDir?.stops || bmtcResult.stops || [];
            return (
              <div style={{ background: C.surface, border: `1.5px solid ${MC.bmtc.color}40`, borderRadius: 14, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <span style={{ fontWeight: 800, fontSize: 15, color: C.text }}>Route: {bmtcResult.route || bmtcRoute}</span>
                    <span style={{ fontSize: 12, color: C.muted, marginLeft: 10 }}>📍 Boarding: <strong style={{ color: MC.bmtc.color }}>{dirBoard}</strong></span>
                  </div>
                  {dirTrips > 0 && (
                    <span style={{ fontSize: 11, fontWeight: 700, color: MC.bmtc.color, background: MC.bmtc.color + "18", padding: "3px 10px", borderRadius: 8 }}>
                      {dirTrips} trips/day
                    </span>
                  )}
                </div>

                {bmtcDirs && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
                    {bmtcDirs.map((d, dIdx) => {
                      const isSel = (activeDir?.direction || "outbound") === d.direction;
                      return (
                        <button
                          key={d.direction}
                          onClick={() => setBmtcDirection(d.direction)}
                          style={{
                            padding: "8px 10px",
                            borderRadius: 10,
                            border: `1.5px solid ${isSel ? MC.bmtc.color : C.border2}`,
                            background: isSel ? MC.bmtc.color + "20" : C.card,
                            color: isSel ? MC.bmtc.color : C.text,
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: "pointer",
                            textAlign: "left",
                            fontFamily: "inherit",
                          }}
                        >
                          <div style={{ fontSize: 10, opacity: 0.8, textTransform: "uppercase", marginBottom: 2 }}>
                            {dIdx === 0 ? "Route 1 · Outbound" : "Route 2 · Inbound"}
                          </div>
                          <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {d.terminals}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {dirTerminals && (
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 8 }}>
                    🛣️ Corridor: <strong style={{ color: C.text }}>{dirTerminals}</strong>
                  </div>
                )}

                <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 8 }}>
                  SCHEDULED DEPARTURES ({activeDir?.direction === "inbound" ? "INBOUND" : "OUTBOUND"}):
                </div>

                {dirDepartures.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxHeight: 200, overflowY: "auto" }}>
                    {dirDepartures.map((t, idx) => {
                      const now = new Date();
                      const currentMinutes = now.getHours() * 60 + now.getMinutes();
                      const [h, min] = t.split(":").map(Number);
                      const depMinutes = h * 60 + min;
                      const isUpcoming = depMinutes >= currentMinutes;

                      return (
                        <span key={idx} style={{ background: isUpcoming ? MC.bmtc.color + "22" : C.card, border: `1px solid ${isUpcoming ? MC.bmtc.color + "55" : C.border2}`, borderRadius: 8, padding: "5px 8px", fontSize: 10, fontWeight: 700, color: isUpcoming ? MC.bmtc.color : C.muted, display: "flex", alignItems: "center", gap: 4 }}>
                          🕒 {t} {isUpcoming && <span style={{ fontSize: 8, verticalAlign: "middle" }}>🟢</span>}
                        </span>
                      );
                    })}
                  </div>
                ) : (
                  <div style={{ fontSize: 10, color: C.muted }}>No scheduled GTFS timings available. Operational window is ~05:00 - 23:30.</div>
                )}

                {dirStops.length > 0 && (
                  <div style={{ marginTop: 10, fontSize: 10, color: C.muted, lineHeight: 1.5 }}>
                    <strong>Stops sequence:</strong> {dirStops.slice(0, 10).join(" → ")}{dirStops.length > 10 ? ` … (+${dirStops.length - 10} more)` : ""}
                  </div>
                )}
              </div>
            );
          })()}
        </div>
      ) : (
        /* NAMMA METRO TIMETABLE FORM */
        <div>
          <div style={{ display: "flex", gap: 12, marginBottom: 16, flexWrap: "wrap", alignItems: "flex-end" }}>
            <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
              <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>Metro Station Name</label>
              <input
                value={metroStation}
                onChange={e => { setMetroStation(e.target.value); setMetroDrop(true); const matches = (stops?.metro || []).filter(s => s.toLowerCase().includes(e.target.value.toLowerCase())).slice(0, 10); setMetroSuggestions(matches); }}
                onFocus={() => { setMetroDrop(true); const matches = (stops?.metro || []).filter(s => s.toLowerCase().includes(metroStation.toLowerCase())).slice(0, 10); setMetroSuggestions(matches); }}
                onBlur={() => setTimeout(() => setMetroDrop(false), 160)}
                placeholder="e.g. Indiranagar, Majestic, MG Road"
                style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
              />
              {metroDrop && metroSuggestions.length > 0 && (
                <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
                  {metroSuggestions.map(s => (
                    <div key={s} onMouseDown={() => { setMetroStation(s); setMetroDrop(false); handleMetroSearch(s); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{s}</div>
                  ))}
                </div>
              )}
            </div>

            <button
              onClick={() => handleMetroSearch()}
              disabled={metroLoading || !metroStation.trim()}
              style={{ background: MC.metro.color, border: "none", borderRadius: 10, padding: "11px 20px", color: "white", fontWeight: 700, cursor: metroLoading ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
              {metroLoading
                ? <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid white", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
                : <Ic n="search" s={14} c="white" />
              }
              Get Metro Timetable
            </button>
          </div>

          {metroError && <div style={{ fontSize: 12, color: C.red, marginBottom: 12 }}>{metroError}</div>}

          {metroResult && (() => {
            const mColor = metroResult.color || MC.metro.color;
            const mDirs = Array.isArray(metroResult.directions) && metroResult.directions.length > 0 ? metroResult.directions : null;
            const activeMDir = mDirs ? (mDirs.find(d => d.direction === metroDirection) || mDirs[0]) : metroResult;
            const mDeps = activeMDir?.departures || metroResult.departures || [];
            return (
              <div style={{ background: C.surface, border: `1.5px solid ${mColor}40`, borderRadius: 14, padding: 16 }}>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
                  <div>
                    <span style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{metroResult.resolved_station || metroStation}</span>
                    <span style={{ fontSize: 11, fontWeight: 700, color: mColor, background: mColor + "18", padding: "3px 10px", borderRadius: 8, marginLeft: 10 }}>
                      {metroResult.line || "Purple Line"}
                    </span>
                  </div>
                  <span style={{ fontSize: 11, color: C.muted }}>Frequency: <strong>{metroResult.frequency}</strong> {metroResult.is_peak ? "(Peak ⚡)" : ""}</span>
                </div>

                {mDirs && (
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginBottom: 12 }}>
                    {mDirs.map((d, dIdx) => {
                      const isSel = (activeMDir?.direction || "outbound") === d.direction;
                      return (
                        <button
                          key={d.direction}
                          onClick={() => setMetroDirection(d.direction)}
                          style={{
                            padding: "8px 10px",
                            borderRadius: 10,
                            border: `1.5px solid ${isSel ? mColor : C.border2}`,
                            background: isSel ? mColor + "20" : C.card,
                            color: isSel ? mColor : C.text,
                            fontWeight: 700,
                            fontSize: 11,
                            cursor: "pointer",
                            textAlign: "left",
                            fontFamily: "inherit",
                          }}
                        >
                          <div style={{ fontSize: 10, opacity: 0.8, textTransform: "uppercase", marginBottom: 2 }}>
                            {dIdx === 0 ? "Route 1 · Outbound" : "Route 2 · Inbound"}
                          </div>
                          <div style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {d.label || d.terminals}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                <div style={{ fontSize: 11, fontWeight: 700, color: C.text, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 8 }}>
                  UPCOMING TRAIN DEPARTURES ({activeMDir?.label || (activeMDir?.direction === "inbound" ? "INBOUND" : "OUTBOUND")}):
                </div>

                {mDeps.length > 0 ? (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8, maxHeight: 180, overflowY: "auto" }}>
                    {mDeps.map((t, idx) => (
                      <span key={idx} style={{ background: mColor + "18", border: `1px solid ${mColor}50`, borderRadius: 8, padding: "5px 10px", fontSize: 11, fontWeight: 700, color: C.text, display: "flex", alignItems: "center", gap: 4 }}>
                        🚇 {t}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: 10, color: C.muted }}>Namma Metro operating hours: 05:00 – 23:00 (Sundays from 07:00).</div>
                )}
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   FARE CALCULATOR PANEL
   Calculates exact stop-to-stop (BMTC) or station-to-station (Metro) fares
───────────────────────────────────────────────────────────── */
function FareCalculatorPanel({ onClose, stops, src, dst }) {
  const [activeMode, setActiveMode] = useState("bmtc"); // "bmtc" | "metro"

  const [fromStop, setFromStop] = useState(src || "Majestic");
  const [toStop, setToStop] = useState(dst || "Indiranagar");
  const [fromDrop, setFromDrop] = useState(false);
  const [toDrop, setToDrop] = useState(false);
  const [fromSuggestions, setFromSuggestions] = useState([]);
  const [toSuggestions, setToSuggestions] = useState([]);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);

  const calculateFare = async (modeVal, sVal, dVal) => {
    const mode = modeVal || activeMode;
    const s = (sVal !== undefined ? sVal : fromStop).trim();
    const d = (dVal !== undefined ? dVal : toStop).trim();

    if (!s || !d) return;
    setLoading(true); setError(null); setResult(null);

    try {
      const res = await fetch(`${API_BASE}/api/fare/calculate?mode=${mode}&source=${encodeURIComponent(s)}&destination=${encodeURIComponent(d)}`);
      if (res.ok) {
        const data = await res.json();
        setResult(data);
      } else {
        setError("Failed to calculate fare for selected locations.");
      }
    } catch {
      setError("Network error calculating transit fare.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    calculateFare("bmtc", fromStop, toStop);
  }, []);

  const handleFromChange = (val) => {
    setFromStop(val); setFromDrop(true);
    if (!val.trim()) { setFromSuggestions([]); return; }
    const pool = activeMode === "metro" ? (stops?.metro || []) : (stops?.bmtc || stops?.all || []);
    const matches = pool.filter(s => s.toLowerCase().includes(val.toLowerCase())).slice(0, 10);
    setFromSuggestions(matches);
  };

  const handleToChange = (val) => {
    setToStop(val); setToDrop(true);
    if (!val.trim()) { setToSuggestions([]); return; }
    const pool = activeMode === "metro" ? (stops?.metro || []) : (stops?.bmtc || stops?.all || []);
    const matches = pool.filter(s => s.toLowerCase().includes(val.toLowerCase())).slice(0, 10);
    setToSuggestions(matches);
  };

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 22, position: "relative", marginBottom: 16 }}>
      <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
      <div style={{ fontWeight: 800, fontSize: 18, color: C.text, display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        <Ic n="table" s={18} c={C.accent} /> Transit Fare Calculator
      </div>

      {/* MODE SELECTOR BUTTONS */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
        <button
          onClick={() => { setActiveMode("bmtc"); calculateFare("bmtc", fromStop, toStop); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "bmtc" ? MC.bmtc.color : C.surface,
            color: activeMode === "bmtc" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "bmtc" ? MC.bmtc.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚌 BMTC Stop-to-Stop Fare
        </button>
        <button
          onClick={() => { setActiveMode("metro"); calculateFare("metro", fromStop, toStop); }}
          style={{
            flex: 1, padding: "10px 14px", borderRadius: 12, fontWeight: 800, fontSize: 13,
            background: activeMode === "metro" ? MC.metro.color : C.surface,
            color: activeMode === "metro" ? "#fff" : C.text,
            border: `1.5px solid ${activeMode === "metro" ? MC.metro.color : C.border2}`,
            cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", gap: 8,
            fontFamily: "inherit",
          }}>
          🚇 Namma Metro Station-to-Station Fare
        </button>
      </div>

      {/* INPUT FIELDS */}
      <div style={{ display: "flex", gap: 12, marginBottom: 18, flexWrap: "wrap", alignItems: "flex-end" }}>
        <div style={{ flex: 1, minWidth: 180, position: "relative" }}>
          <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>
            {activeMode === "metro" ? "From Metro Station" : "From Bus Stop"}
          </label>
          <input
            value={fromStop}
            onChange={e => handleFromChange(e.target.value)}
            onFocus={() => { setFromDrop(true); handleFromChange(fromStop); }}
            onBlur={() => setTimeout(() => setFromDrop(false), 160)}
            placeholder={activeMode === "metro" ? "e.g. Majestic, Indiranagar" : "e.g. Hebbal, Silk Board"}
            style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
          />
          {fromDrop && fromSuggestions.length > 0 && (
            <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
              {fromSuggestions.map(s => (
                <div key={s} onMouseDown={() => { setFromStop(s); setFromDrop(false); calculateFare(activeMode, s, toStop); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{s}</div>
              ))}
            </div>
          )}
        </div>

        <div style={{ flex: 1, minWidth: 180, position: "relative" }}>
          <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>
            {activeMode === "metro" ? "To Metro Station" : "To Bus Stop"}
          </label>
          <input
            value={toStop}
            onChange={e => handleToChange(e.target.value)}
            onFocus={() => { setToDrop(true); handleToChange(toStop); }}
            onBlur={() => setTimeout(() => setToDrop(false), 160)}
            placeholder={activeMode === "metro" ? "e.g. Whitefield, MG Road" : "e.g. Banashankari, Electronic City"}
            style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
          />
          {toDrop && toSuggestions.length > 0 && (
            <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
              {toSuggestions.map(s => (
                <div key={s} onMouseDown={() => { setToStop(s); setToDrop(false); calculateFare(activeMode, fromStop, s); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{s}</div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => calculateFare()}
          disabled={loading || !fromStop.trim() || !toStop.trim()}
          style={{ background: activeMode === "metro" ? MC.metro.color : MC.bmtc.color, border: "none", borderRadius: 10, padding: "11px 20px", color: "white", fontWeight: 700, cursor: loading ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {loading ? "Calculating…" : "Calculate Price"}
        </button>
      </div>

      {error && <div style={{ fontSize: 12, color: C.red, marginBottom: 12 }}>{error}</div>}

      {result && (
        <div style={{ background: C.surface, border: `1.5px solid ${activeMode === "metro" ? MC.metro.color : MC.bmtc.color}40`, borderRadius: 14, padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
            <div>
              <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>
                {result.source} → {result.destination}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                📍 Distance: <strong>{result.distance_km} km</strong>
              </div>
            </div>
            <span style={{ fontSize: 11, fontWeight: 700, color: activeMode === "metro" ? MC.metro.color : MC.bmtc.color, background: (activeMode === "metro" ? MC.metro.color : MC.bmtc.color) + "18", padding: "4px 12px", borderRadius: 10 }}>
              {activeMode === "metro" ? "NAMMA METRO TICKET" : "BMTC BUS FARE"}
            </span>
          </div>

          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
            {activeMode === "metro" ? (
              <>
                <div style={{ background: C.card, border: `1px solid ${C.border2}`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>Single Journey Token</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: C.text, marginTop: 4 }}>₹{result.token_fare}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>Standard paper token / QR</div>
                </div>
                <div style={{ background: MC.metro.color + "12", border: `1px solid ${MC.metro.color}40`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: MC.metro.color, textTransform: "uppercase" }}>Namma Metro Smart Card (5% Off)</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: MC.metro.color, marginTop: 4 }}>₹{result.smart_card_fare}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>Automatic gate tap discount</div>
                </div>
              </>
            ) : (
              <>
                <div style={{ background: C.card, border: `1px solid ${C.border2}`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase" }}>BMTC Ordinary Non-AC</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: C.text, marginTop: 4 }}>₹{result.ordinary_fare}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>
                    Adult ticket (from ₹6)
                    {(result.ordinary_child_fare != null || result.ordinary_senior_fare != null) && (
                      <> · Child: ₹{result.ordinary_child_fare} · Senior: ₹{result.ordinary_senior_fare}</>
                    )}
                  </div>
                </div>
                <div style={{ background: MC.bmtc.color + "12", border: `1px solid ${MC.bmtc.color}40`, borderRadius: 12, padding: 14 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: MC.bmtc.color, textTransform: "uppercase" }}>BMTC Vajra AC</div>
                  <div style={{ fontSize: 22, fontWeight: 900, color: MC.bmtc.color, marginTop: 4 }}>₹{result.vajra_fare}</div>
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>
                    Volvo AC (incl. 5% GST)
                    {(result.vajra_child_fare != null || result.vajra_senior_fare != null) && (
                      <> · Child: ₹{result.vajra_child_fare} · Senior: ₹{result.vajra_senior_fare}</>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   STOPS INFO PANEL
   Nearest bus stop & metro station near me or for a place
───────────────────────────────────────────────────────────── */
function StopsInfoPanel({ onClose, stops }) {
  const [searchQuery, setSearchQuery] = useState("Indiranagar");
  const [suggestions, setSuggestions] = useState([]);
  const [dropOpen, setDropOpen] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [data, setData] = useState(null);

  const [selectedBusStop, setSelectedBusStop] = useState("");
  const [visitingBuses, setVisitingBuses] = useState([]);
  const [busLoading, setBusLoading] = useState(false);

  const [activeBusRoute, setActiveBusRoute] = useState("");
  const [activeBusSchedule, setActiveBusSchedule] = useState(null);
  const [busScheduleLoading, setBusScheduleLoading] = useState(false);

  const fetchStopsInfoData = async (queryVal, lat, lng) => {
    setLoading(true); setError(null); setData(null);
    setDropOpen(false); setSelectedBusStop(""); setVisitingBuses([]); setActiveBusRoute("");

    let url = `${API_BASE}/api/stops/info`;
    const params = [];
    if (queryVal) params.push(`query=${encodeURIComponent(queryVal)}`);
    if (lat) params.push(`lat=${lat}`);
    if (lng) params.push(`lng=${lng}`);
    if (params.length) url += `?${params.join("&")}`;

    try {
      const res = await fetch(url);
      if (res.ok) {
        const d = await res.json();
        setData(d);
        if (d.nearest_bmtc?.stop_name) {
          setSelectedBusStop(d.nearest_bmtc.stop_name);
          setVisitingBuses(d.nearest_bmtc.visiting_buses || []);
        }
      } else {
        setError("Failed to resolve nearest stops.");
      }
    } catch {
      setError("Network error fetching stops info.");
    } finally {
      setLoading(false);
    }
  };

  const handleNearMe = () => {
    setSearchQuery("Current Location");
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        pos => fetchStopsInfoData(null, pos.coords.latitude, pos.coords.longitude),
        () => fetchStopsInfoData(null, 12.93496, 77.53488)
      );
    } else {
      fetchStopsInfoData(null, 12.93496, 77.53488);
    }
  };

  const handleQueryChange = (val) => {
    setSearchQuery(val);
    setDropOpen(true);
    if (!val.trim()) { setSuggestions([]); return; }
    const q = val.toLowerCase();
    const matches = (stops?.all || []).filter(s => s.toLowerCase().includes(q)).slice(0, 10);
    setSuggestions(matches);
  };

  const loadBusesForStop = async (stopName) => {
    setSelectedBusStop(stopName);
    setBusLoading(true);
    setVisitingBuses([]);
    setActiveBusRoute("");
    try {
      const res = await fetch(`${API_BASE}/api/stops/bmtc-buses?stop=${encodeURIComponent(stopName)}`);
      if (res.ok) {
        const d = await res.json();
        setVisitingBuses((d.buses || []).map(b => b.route));
      }
    } catch {
    } finally {
      setBusLoading(false);
    }
  };

  const loadBusSchedule = async (route, stopName) => {
    setActiveBusRoute(route);
    setBusScheduleLoading(true);
    setActiveBusSchedule(null);
    try {
      const res = await fetch(`${API_BASE}/api/bmtc/route-timetable?route=${encodeURIComponent(route)}&stop=${encodeURIComponent(stopName)}`);
      if (res.ok) {
        const d = await res.json();
        setActiveBusSchedule(d);
      }
    } catch {
    } finally {
      setBusScheduleLoading(false);
    }
  };

  useEffect(() => {
    fetchStopsInfoData("Indiranagar");
  }, []);

  const bmtc = data?.nearest_bmtc;
  const metro = data?.nearest_metro;

  return (
    <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 16, padding: 22, position: "relative", marginBottom: 16 }}>
      <button onClick={onClose} style={{ position: "absolute", top: 16, right: 16, background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
      <div style={{ fontWeight: 800, fontSize: 18, color: C.text, display: "flex", alignItems: "center", gap: 8, marginBottom: 18 }}>
        <Ic n="pin" s={18} c={C.accent} /> Nearest Stops & Stations Info
      </div>

      {/* CONTROLS */}
      <div style={{ display: "flex", gap: 10, marginBottom: 20, flexWrap: "wrap", alignItems: "flex-end" }}>
        <button
          onClick={handleNearMe}
          style={{
            background: C.accent, border: "none", borderRadius: 10, padding: "11px 18px", color: "white",
            fontWeight: 800, cursor: "pointer", fontFamily: "inherit", fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0
          }}>
          📍 Near Me
        </button>

        <div style={{ flex: 1, minWidth: 220, position: "relative" }}>
          <label style={{ display: "block", fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>
            Search Particular Place / Stop
          </label>
          <input
            value={searchQuery}
            onChange={e => handleQueryChange(e.target.value)}
            onFocus={() => { setDropOpen(true); handleQueryChange(searchQuery); }}
            onBlur={() => setTimeout(() => setDropOpen(false), 160)}
            onKeyDown={e => { if (e.key === "Enter") fetchStopsInfoData(searchQuery); }}
            placeholder="Type place or landmark (e.g. Koramangala, Indiranagar, Whitefield)…"
            style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
          />
          {dropOpen && suggestions.length > 0 && (
            <div style={{ position: "absolute", top: "105%", left: 0, right: 0, background: C.card, border: `1px solid ${C.border}`, borderRadius: 10, zIndex: 12, maxHeight: 180, overflowY: "auto", boxShadow: "0 8px 24px #00000050" }}>
              {suggestions.map(s => (
                <div key={s} onMouseDown={() => { setSearchQuery(s); setDropOpen(false); fetchStopsInfoData(s); }} style={{ padding: "8px 12px", fontSize: 12, cursor: "pointer", color: C.text, borderBottom: `1px solid ${C.border2}` }} onMouseEnter={e => e.target.style.background = C.surface} onMouseLeave={e => e.target.style.background = "transparent"}>{s}</div>
              ))}
            </div>
          )}
        </div>

        <button
          onClick={() => fetchStopsInfoData(searchQuery)}
          disabled={loading || !searchQuery.trim()}
          style={{ background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, padding: "11px 18px", color: C.text, fontWeight: 700, cursor: loading ? "wait" : "pointer", fontFamily: "inherit", fontSize: 13, display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
          {loading ? "Searching…" : "Find Stops"}
        </button>
      </div>

      {loading && <div style={{ fontSize: 12, color: C.muted, padding: 20 }}>Resolving nearest stops and bus schedules…</div>}
      {error && <div style={{ fontSize: 12, color: C.red, padding: 10 }}>{error}</div>}

      {data && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20 }}>
          {/* NEAREST METRO CARD */}
          {metro && (
            <div style={{ background: C.surface, borderRadius: 14, border: `1.5px solid ${metro.color || MC.metro.color}50`, padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <div style={{ width: 10, height: 10, borderRadius: "50%", background: metro.color || MC.metro.color }} />
                  <span style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{metro.station_name}</span>
                </div>
                <span style={{ fontSize: 11, color: metro.color || MC.metro.color, fontWeight: 700, background: (metro.color || MC.metro.color) + "18", padding: "3px 10px", borderRadius: 8 }}>
                  {metro.line}
                </span>
              </div>
              <div style={{ fontSize: 12, color: C.muted, marginBottom: 12 }}>
                📍 <strong>{metro.distance_km} km away</strong> · Frequency: <strong>{metro.frequency}</strong> {metro.is_peak ? "(Peak ⚡)" : ""}
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.text, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 8 }}>
                UPCOMING TRAIN DEPARTURES:
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {metro.departures && metro.departures.length > 0 ? (
                  metro.departures.map((t, idx) => (
                    <span key={idx} style={{ background: (metro.color || MC.metro.color) + "18", border: `1px solid ${(metro.color || MC.metro.color)}50`, borderRadius: 8, padding: "5px 8px", fontSize: 11, fontWeight: 700, color: C.text, display: "flex", alignItems: "center", gap: 4 }}>
                      🚇 {t}
                    </span>
                  ))
                ) : (
                  <span style={{ fontSize: 11, color: C.muted }}>Train service running 05:00 – 23:00.</span>
                )}
              </div>
            </div>
          )}

          {/* NEAREST BMTC BUS STOP CARD */}
          {bmtc && (
            <div style={{ background: C.surface, borderRadius: 14, border: `1.5px solid ${MC.bmtc.color}50`, padding: 16 }}>
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <span style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{bmtc.stop_name}</span>
                <span style={{ fontSize: 11, fontWeight: 700, color: MC.bmtc.color, background: MC.bmtc.color + "18", padding: "3px 10px", borderRadius: 8 }}>
                  {bmtc.distance_km} KM AWAY
                </span>
              </div>

              {/* Nearby stops chips */}
              {bmtc.nearby_stops && bmtc.nearby_stops.length > 0 && (
                <div style={{ marginBottom: 12 }}>
                  <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", marginBottom: 6 }}>Nearby Alternative Stops:</div>
                  <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 4 }}>
                    {bmtc.nearby_stops.map(s => (
                      <button key={s.stop_name} onClick={() => loadBusesForStop(s.stop_name)} style={{
                        background: selectedBusStop === s.stop_name ? MC.bmtc.color + "22" : C.card,
                        border: `1px solid ${selectedBusStop === s.stop_name ? MC.bmtc.color : C.border2}`,
                        borderRadius: 8, padding: "4px 8px", fontSize: 10, fontWeight: 700, color: C.text, cursor: "pointer", fontFamily: "inherit", whiteSpace: "nowrap"
                      }}>{s.stop_name}</button>
                    ))}
                  </div>
                </div>
              )}

              <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em", textTransform: "uppercase", marginBottom: 8 }}>
                ALL BUSES VISITING THIS STOP ({selectedBusStop}):
              </div>

              {busLoading ? (
                <div style={{ fontSize: 11, color: C.muted }}>Loading buses…</div>
              ) : visitingBuses.length > 0 ? (
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 180, overflowY: "auto" }}>
                  {visitingBuses.map(r => {
                    const isActive = activeBusRoute === r;
                    return (
                      <button
                        key={r}
                        onClick={() => loadBusSchedule(r, selectedBusStop)}
                        style={{
                          background: isActive ? MC.bmtc.color : MC.bmtc.color + "18",
                          color: isActive ? "#fff" : MC.bmtc.color,
                          border: `1px solid ${MC.bmtc.color}50`,
                          borderRadius: 8, padding: "5px 10px", fontSize: 11, fontWeight: 700,
                          cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 4
                        }}>
                        🚌 {r}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div style={{ fontSize: 11, color: C.muted }}>No recorded bus numbers for this stop.</div>
              )}

              {/* Active Bus Schedule view */}
              {activeBusRoute && (
                <div style={{ marginTop: 14, background: C.card, border: `1px solid ${MC.bmtc.color}40`, borderRadius: 10, padding: 10 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
                    <span style={{ fontSize: 12, fontWeight: 800, color: C.text }}>Bus {activeBusRoute} Departure Schedule</span>
                    <button onClick={() => setActiveBusRoute("")} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 12 }}>✕</button>
                  </div>
                  {busScheduleLoading ? (
                    <div style={{ fontSize: 11, color: C.muted }}>Fetching timings…</div>
                  ) : activeBusSchedule?.departures && activeBusSchedule.departures.length > 0 ? (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, maxHeight: 100, overflowY: "auto" }}>
                      {activeBusSchedule.departures.map((t, idx) => (
                        <span key={idx} style={{ background: MC.bmtc.color + "18", borderRadius: 6, padding: "4px 8px", fontSize: 10, fontWeight: 700, color: C.text }}>
                          🕒 {t}
                        </span>
                      ))}
                    </div>
                  ) : (
                    <div style={{ fontSize: 10, color: C.muted }}>Regular service running ~05:30 - 23:00.</div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   RESULT CARD
───────────────────────────────────────────────────────────── */
function ResultCard({
  modeKey,
  data,
  selected,
  onSelect,
  selectedCabVehicle,
  setSelectedCabVehicle,
  selectedMultimodalOption,
  setSelectedMultimodalOption,
  onOpenRideMode,
  onStartNavigation,
  onOpenModeDetail,
  onOpenSeeAllBuses,
  onQuickSwitchBus,
  isDetailView = false
}) {
  const [tab, setTab] = useState(null);
  const [cabFilter, setCabFilter] = useState("all");
  const [cabProviderFilter, setCabProviderFilter] = useState("all");
  const m = MC[modeKey] || { label: modeKey, short: modeKey, color: C.accent, bg: C.surface, icon: "route", line: "" };
  const isSelected = selected === modeKey;

  // Compute real duration from segment_times if available
  const realDuration = (() => {
    const times = data?.segment_times || [];
    if (times.length > 0) {
      try {
        const dep = times[0].departure;
        const arr = times[times.length - 1].arrival;
        if (dep && arr) {
          const [dh, dm] = dep.split(":").map(Number);
          const [ah, am] = arr.split(":").map(Number);
          const mins = (ah * 60 + am) - (dh * 60 + dm);
          if (mins > 0) return mins;
        }
      } catch { }
    }
    return data?.time || 0;
  })();

  if (!data?.available) return (
    <div style={{ background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: 20, opacity: 0.5 }}>
      <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
        <div style={{ width: 40, height: 40, borderRadius: 10, background: m.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Ic n={m.icon} s={20} c={m.color} />
        </div>
        <div>
          <div style={{ fontWeight: 700, color: C.text }}>{m.label}</div>
          <div style={{ fontSize: 12, color: C.muted }}>{data?.error || "Not available"}</div>
        </div>
      </div>
    </div>
  );

  return (
    <div onClick={() => onOpenModeDetail ? onOpenModeDetail(modeKey) : onSelect(modeKey)} style={{
      background: C.card, borderRadius: 16,
      border: `2px solid ${isSelected ? m.color : data.recommended ? m.color + "55" : C.border}`,
      boxShadow: isSelected ? `0 0 0 4px ${m.color}14, 0 12px 40px ${m.color}14` : "none",
      cursor: "pointer", transition: "all 0.18s", overflow: "hidden", position: "relative",
      display: "flex", flexDirection: "column", justifyContent: "space-between", height: "100%",
      gridColumn: ((isDetailView && (modeKey === "multimodal" || modeKey === "cab")) || tab) ? "1 / -1" : "auto"
    }}>
      <div style={{ flex: 1, display: "flex", flexDirection: "column" }}>
        {data.tag && (
        <div style={{ position: "absolute", top: 0, right: 0, background: m.color, color: "white", fontSize: 10, fontWeight: 800, padding: "4px 14px 4px 10px", borderBottomLeftRadius: 10 }}>
          {data.tag.toUpperCase()}
        </div>
      )}

      {/* Header */}
      <div style={{ padding: "16px 16px 10px", display: "flex", gap: 12, alignItems: "center" }}>
        <div style={{ width: 42, height: 42, borderRadius: 12, background: m.bg, border: `1.5px solid ${m.color}44`, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
          <Ic n={m.icon} s={20} c={m.color} />
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 800, fontSize: 15, color: C.text }}>{m.label}</span>
            {data.aiRank && (
              <span style={{
                background: data.aiRank === 1 ? "#fef08a" : "rgba(124, 58, 237, 0.1)",
                color: data.aiRank === 1 ? "#854d0e" : "#7c3aed",
                border: `1px solid ${data.aiRank === 1 ? "#fde047" : "rgba(124, 58, 237, 0.25)"}`,
                borderRadius: 6,
                padding: "1px 5px",
                fontSize: 9.5,
                fontWeight: 800
              }}>
                #{data.aiRank} AI {data.aiScore ? `(${data.aiScore}%)` : ""}
              </span>
            )}
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 1 }}>{m.line}</div>
          {modeKey === "bmtc" && (
            <div style={{ display: "flex", gap: 4, flexWrap: "wrap", marginTop: 6 }}>
              {data.all_direct && data.all_direct.length > 0 ? (
                data.all_direct.slice(0, 6).map(rn => {
                  const rLive = data.live_tracking?.by_route?.[rn];
                  const hasLiveEta = rLive && rLive.approaching_count > 0 && rLive.eta_minutes != null;
                  return (
                    <span key={rn} style={{
                      background: hasLiveEta ? "rgba(16, 185, 129, 0.14)" : (isVajraBus(rn) ? C.accent + "18" : m.color + "12"),
                      color: hasLiveEta ? "#10b981" : (isVajraBus(rn) ? C.accent : m.color),
                      border: `1px solid ${hasLiveEta ? "rgba(16, 185, 129, 0.45)" : (isVajraBus(rn) ? C.accent : m.color) + "33"}`,
                      borderRadius: 5, padding: "2px 6px", fontSize: 10, fontWeight: 700,
                      display: "inline-flex", alignItems: "center", gap: 4,
                    }}>
                      {hasLiveEta && <span style={{ width: 5, height: 5, borderRadius: "50%", background: "#10b981" }} />}
                      <span>{rn}</span>
                      {hasLiveEta && <span style={{ fontWeight: 800 }}>· {rLive.eta_minutes}m</span>}
                    </span>
                  );
                })
              ) : data.segments && data.segments.length > 0 ? (
                data.segments.map((seg, sidx) => (
                  <span key={sidx} style={{ display: "inline-flex", alignItems: "center", gap: 3 }}>
                    <span style={{
                      background: isVajraBus(seg.route) ? C.accent + "18" : m.color + "12",
                      color: isVajraBus(seg.route) ? C.accent : m.color,
                      border: `1px solid ${isVajraBus(seg.route) ? C.accent : m.color}33`,
                      borderRadius: 4, padding: "2px 6px", fontSize: 10, fontWeight: 700,
                    }}>{seg.route}</span>
                    {sidx < data.segments.length - 1 && <span style={{ color: C.muted, fontSize: 10, fontWeight: 700 }}>→</span>}
                  </span>
                ))
              ) : null}
            </div>
          )}
          {modeKey === "bmtc" && onOpenSeeAllBuses && (
            <div style={{ marginTop: 8 }}>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  onOpenSeeAllBuses();
                }}
                style={{
                  background: "rgba(245, 158, 11, 0.12)",
                  border: "1px solid rgba(245, 158, 11, 0.35)",
                  color: "#f59e0b",
                  borderRadius: 8,
                  padding: "5px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  fontFamily: "inherit"
                }}
              >
                <Ic n="list" s={13} c="#f59e0b" />
                <span>
                    See All Buses ({(data.all_direct_count ?? data.all_direct?.length ?? 0) + (data.all_transfers_count || 0) || "Available"}) →
                  </span>
              </button>
            </div>
          )}
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontWeight: 800, fontSize: 18, color: m.color }}>
            {modeKey === "cab"
              ? data.cost_max && data.cost_max > data.cost
                ? `Est. ₹${data.cost} – ₹${data.cost_max}`
                : `Est. ₹${data.cost}`
              : data.cost === 0 && modeKey === "walk"
                ? "₹0 (Free)"
                : `₹${data.cost}`}
          </div>
          <div style={{ fontSize: 11, color: C.muted }}>{realDuration} min</div>
          {(data.passengers || 1) > 1 && data.cost > 0 && modeKey !== "walk" && (
            <div style={{ fontSize: 10, fontWeight: 700, color: "#10b981", marginTop: 1 }}>
              ~₹{data.per_person_cost || Math.max(1, Math.round(data.cost / data.passengers))}/person ({data.passengers} pax)
            </div>
          )}
        </div>
      </div>

      {/* Live BMTC Bus Radar & Nearest Approaching Bus Recommendation (Detail Page) */}
      {isDetailView && modeKey === "bmtc" && data.live_tracking && (() => {
        const lt = data.live_tracking;
        const rec = lt.nearest_approaching_bus;
        const approachingBuses = (lt.live_buses || []).filter(b => b.direction_status === "approaching");
        const recRoute = rec?.matched_plan_route || rec?.route_short_name || data.route;
        const isApproaching = rec && rec.direction_status === "approaching";

        return (
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              margin: "0 14px 10px",
              borderRadius: 12,
              padding: "10px 12px",
              background: isApproaching
                ? "linear-gradient(135deg, rgba(16, 185, 129, 0.13), rgba(59, 130, 246, 0.06))"
                : "rgba(148, 163, 184, 0.08)",
              border: `1.5px solid ${isApproaching ? "rgba(16, 185, 129, 0.42)" : C.border2}`,
            }}
          >
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <span style={{
                  width: 8, height: 8, borderRadius: "50%",
                  background: isApproaching ? "#10b981" : "#94a3b8",
                  boxShadow: isApproaching ? "0 0 0 4px rgba(16, 185, 129, 0.22)" : "none",
                  animation: isApproaching ? "livePulse 1.6s infinite" : "none",
                  flexShrink: 0,
                }} />
                <span style={{ fontSize: 10.5, fontWeight: 800, letterSpacing: "0.05em", color: isApproaching ? "#10b981" : C.muted }}>
                  {isApproaching ? "LIVE BUS RADAR · NEAREST APPROACHING" : "LIVE BUS RADAR"}
                </span>
              </div>
              {lt.feed_age_sec != null && (
                <span style={{ fontSize: 9.5, fontWeight: 700, color: C.muted }}>
                  GTFS-RT · {lt.feed_age_sec <= 60 ? `${lt.feed_age_sec}s ago` : `${Math.round(lt.feed_age_sec / 60)}m ago`}
                </span>
              )}
            </div>

            {rec ? (
              <div style={{ marginTop: 6, display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
                <div style={{ minWidth: 0, flex: 1 }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                    <span style={{
                      background: isApproaching ? "#10b981" : "#64748b",
                      color: "#fff", borderRadius: 6, padding: "2px 7px", fontSize: 11, fontWeight: 800,
                    }}>{recRoute}</span>
                    {rec.vehicle_label && (
                      <span style={{ fontSize: 11, fontWeight: 700, color: C.text, background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 5, padding: "1px 6px" }}>
                        🚌 {rec.vehicle_label}
                      </span>
                    )}
                    <span style={{ fontSize: 12.5, fontWeight: 900, color: isApproaching ? "#10b981" : C.muted }}>
                      {isApproaching && rec.eta_minutes != null
                        ? (rec.eta_minutes <= 1 ? "Arriving now" : `${rec.eta_minutes} min away`)
                        : (rec.direction_status === "passed_boarding" ? "Last bus passed stop" : "En route")}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 3 }}>
                    {rec.stops_away != null ? `${rec.stops_away} stops away` : (rec.distance_to_board_km != null ? `${rec.distance_to_board_km} km away` : "")}
                    {rec.current_stop_name ? ` · Near ${rec.current_stop_name}` : ""}
                    {rec.speed_kmh ? ` · ${rec.speed_kmh} km/h` : ""}
                  </div>
                </div>
                {isApproaching && recRoute && recRoute !== data.route && onQuickSwitchBus && (
                  <button
                    onClick={() => onQuickSwitchBus(recRoute)}
                    style={{
                      background: "#10b981", color: "#fff", border: "none", borderRadius: 7,
                      padding: "5px 10px", fontSize: 10.5, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
                    }}
                  >
                    Board {recRoute} ✓
                  </button>
                )}
              </div>
            ) : (
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                No active GPS telemetry on this route right now — showing scheduled arrival estimate.
              </div>
            )}

            {approachingBuses.length > 1 && (
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap", marginTop: 7, paddingTop: 6, borderTop: `1px dashed ${C.border2}` }}>
                <span style={{ fontSize: 10, color: C.muted, fontWeight: 700 }}>Next live:</span>
                {approachingBuses.slice(1, 3).map((b, bi) => (
                  <span key={bi} style={{ fontSize: 10, color: C.text, background: C.surface, border: `1px solid ${C.border}`, borderRadius: 5, padding: "1px 6px", fontWeight: 600 }}>
                    {b.route_short_name} ({b.vehicle_label}) · {b.eta_minutes != null ? `${b.eta_minutes}m` : "Live"}
                  </span>
                ))}
              </div>
            )}
          </div>
        );
      })()}

      {/* Compact one-line summary for overview cards */}
      {!isDetailView && (
        <div style={{ margin: "0 14px 10px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap", fontSize: 11.5, color: C.muted }}>
          <span>{data.transfers} transfer{data.transfers !== 1 ? "s" : ""} · {data.distance} km · {data.departure} → {data.arrival}</span>
          {modeKey === "bmtc" && data.frequency && (
            <span style={{ color: "#10b981", fontWeight: 700 }}>{data.frequency}</span>
          )}
        </div>
      )}

      {/* Stats strip (Detail Page) */}
      {isDetailView && (
      <div style={{ margin: "0 14px 14px", background: C.surface, borderRadius: 10, padding: "10px 14px", display: "flex", flexWrap: "wrap" }}>
        {[
          { icon: "clock", val: `${realDuration} min` },
          { icon: "transfer", val: `${data.transfers} transfer${data.transfers !== 1 ? "s" : ""}` },
          { icon: "mappin", val: `${data.distance} km` },
          { icon: "now", val: `${data.departure} → ${data.arrival}${data.waiting_time !== undefined && data.waiting_time !== null ? ` (${data.waiting_time}m wait)` : ""}` },
        ].map((s, i) => (
          <div key={i} style={{ flex: "1 1 50%", display: "flex", alignItems: "center", gap: 5, padding: "3px 0" }}>
            <Ic n={s.icon} s={11} c={C.muted} />
            <span style={{ fontSize: 12, color: C.text }}>{s.val}</span>
          </div>
        ))}
      </div>
      )}

      {/* Short-Distance BMTC Recommendation Advisory (Detail Page) */}
      {isDetailView && modeKey === "bmtc" && (data.distance < 1.0 || data.short_distance_info) && (() => {
        const info = data.short_distance_info || {};
        const distKm = data.distance || info.distance_km || 0.7;
        const walkMins = info.walking_time_mins || Math.round((distKm / 5.0) * 60.0);
        const avail = info.availability || (data.all_direct && data.all_direct.length >= 3 ? "HIGH" : (data.all_direct && data.all_direct.length === 2 ? "MEDIUM" : (data.all_direct && data.all_direct.length === 1 ? "LOW" : "NONE")));
        const recom = info.recommendation || (avail === "HIGH" ? "bmtc" : avail === "MEDIUM" ? "both" : "walk");

        const availBg = avail === "HIGH" ? "rgba(16, 185, 129, 0.15)" : avail === "MEDIUM" ? "rgba(245, 158, 11, 0.15)" : "rgba(239, 68, 68, 0.15)";
        const availColor = avail === "HIGH" ? "#10b981" : avail === "MEDIUM" ? "#f59e0b" : "#ef4444";

        return (
          <div style={{
            margin: "0 14px 14px",
            padding: "14px",
            borderRadius: 12,
            background: avail === "HIGH" ? "rgba(16, 185, 129, 0.08)" : avail === "MEDIUM" ? "rgba(245, 158, 11, 0.08)" : "rgba(239, 68, 68, 0.08)",
            border: `1.5px solid ${availColor}44`,
            display: "flex",
            flexDirection: "column",
            gap: 10
          }}>
            {/* Header */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 6 }}>
              <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>
                {info.title || (avail === "HIGH" ? "🚌 BMTC is available frequently" : avail === "MEDIUM" ? "🚌 BMTC is available" : "🚶 Short-distance trip")}
              </div>
              <span style={{
                fontSize: 10,
                fontWeight: 800,
                padding: "3px 8px",
                borderRadius: 6,
                background: availBg,
                color: availColor,
                border: `1px solid ${availColor}66`,
                letterSpacing: "0.03em"
              }}>
                BUS AVAILABILITY: {avail}
              </span>
            </div>

            {/* Walking Time Calculation */}
            <div style={{ fontSize: 12, color: C.text, display: "flex", alignItems: "center", gap: 6, background: C.card + "aa", padding: "8px 10px", borderRadius: 8, border: `1px solid ${C.border}` }}>
              <span>🚶</span>
              <span>Walking may take approximately <strong>{walkMins} minutes</strong> ({distKm} km at 5 km/h).</span>
            </div>

            {/* Bus Availability Info / Message */}
            <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.4 }}>
              {info.message || (avail === "HIGH"
                ? `Although the destination is nearby (${distKm} km), multiple BMTC buses are available from your nearby stop. Taking the bus may be convenient.`
                : avail === "MEDIUM"
                ? `The destination is close (${distKm} km) and walking may take approximately ${walkMins} minutes. A BMTC bus is available, but you may need to wait.`
                : avail === "LOW"
                ? `The destination is only ${distKm} km away. BMTC availability is low at your nearby stop. You may need to wait longer for a bus.`
                : `Your destination is only ${distKm} km away. No suitable BMTC service was found near your current location.`
              )}
            </div>

            {/* Recommendation Box */}
            <div style={{
              padding: "9px 12px",
              borderRadius: 8,
              background: recom === "bmtc" ? "rgba(16, 185, 129, 0.15)" : recom === "both" ? "rgba(245, 158, 11, 0.15)" : "rgba(59, 130, 246, 0.15)",
              color: recom === "bmtc" ? "#10b981" : recom === "both" ? "#f59e0b" : "#3b82f6",
              fontWeight: 800,
              fontSize: 12,
              display: "flex",
              alignItems: "center",
              gap: 6,
              border: `1px solid ${recom === "bmtc" ? "#10b98144" : recom === "both" ? "#f59e0b44" : "#3b82f644"}`
            }}>
              <span>💡</span>
              <span>{info.recommendation_text || (recom === "bmtc" ? "BMTC recommended" : recom === "both" ? "Both options available (BMTC or Walk)" : "Walking may be more convenient for this short trip")}</span>
            </div>

            {/* Data Source Disclaimer */}
            <div style={{ fontSize: 10, color: C.muted, opacity: 0.7, textAlign: "right", fontStyle: "italic" }}>
              {info.data_source_note || "Based on available route/service data"}
            </div>
          </div>
        );
      })()}

      {/* Cab Short-Distance Warning (Detail Page) */}
      {isDetailView && modeKey === "cab" && (data.distance < 1.0 || data.is_short_distance) && (
        <div style={{
          margin: "0 14px 14px",
          padding: "12px 14px",
          borderRadius: 10,
          background: "rgba(245, 158, 11, 0.12)",
          border: "1.5px solid rgba(245, 158, 11, 0.4)",
          color: "#f59e0b"
        }}>
          <div style={{ fontWeight: 800, fontSize: 13, marginBottom: 4, display: "flex", alignItems: "center", gap: 6 }}>
            <span>⚠️</span> <span>Short-distance trip</span>
          </div>
          <div style={{ fontSize: 12, color: C.text, opacity: 0.9, lineHeight: 1.4 }}>
            {data.short_distance_warning || "The distance is very short. Some drivers may be less likely to accept the request. Consider offering a tip if appropriate."}
          </div>
        </div>
      )}

      {/* Cab options section - only visible on cab detail page */}
      {(() => {
        if (!isDetailView || modeKey !== "cab" || !isSelected || !data.all_estimates) return null;

        const getVehicleCategory = (est) => {
          const key = (est.vehicle_key || "").toLowerCase();
          const name = (est.vehicle_name || "").toLowerCase();
          // Special service types — check flags first (highest priority)
          if (est.parcel || est.vtype === "parcel" || key.includes("parcel")) return "parcel";
          if (est.rental || est.vtype === "rental" || key.includes("hourly") || key.includes("rental")) return "rental";
          if (est.pet || est.vtype === "pet") return "pet";
          if (est.book_any || est.vtype === "book_any" || name === "book any") return "book_any";
          // Transport types
          if (key.includes("auto") || name.includes("auto")) return "auto";
          if (est.vtype === "scooty" || key.includes("scooty") || name.includes("scooty")) return "scooty";
          if (est.saver || est.vtype === "saver" || key.includes("saver")) return "saver";
          if (key.includes("bike") || name.includes("bike") || key.includes("moto") || name.includes("moto")) return "bike";
          if (est.vtype === "priority" || key.includes("priority")) return "priority";
          if (est.black || est.vtype === "black") return "black";
          if (
            key.includes("ac_cab") || name.includes("cab (ac)") ||
            key.includes("premier") || name.includes("premier") ||
            key.includes("prime") || name.includes("prime") ||
            key.includes("prime_plus") || name.includes("prime plus") ||
            key.includes("green") || name.includes("green") ||
            key.includes("lux") || name.includes("lux") ||
            key.includes("sedan") || name.includes("sedan") ||
            key.includes("go_ac") || name.includes("go ac") ||
            name.includes("ac cab") || name.includes("ac,")
          ) return "ac_cab";
          if (key.includes("xl") || name.includes("xl") || key.includes("suv") || name.includes("suv")) return "other";
          return "cab";
        };

        const PROVIDER_STYLES = {
          namma_yatri: { bg: "#eab308", text: "#000", label: "Namma Yatri" },
          uber: { bg: "#111827", text: "#fff", label: "Uber" },
          ola: { bg: "#84cc16", text: "#000", label: "Ola" },
          rapido: { bg: "#ea580c", text: "#fff", label: "Rapido" },
        };

        // Special badge config for all vehicle types
        const SPECIAL_BADGES = {
          parcel: { label: "PARCEL", color: "#f59e0b", icon: "📦" },
          rental: { label: "HOURLY", color: "#8b5cf6", icon: "⏱️" },
          priority: { label: "PRIORITY", color: "#06b6d4", icon: "⚡" },
          pet: { label: "PET", color: "#f472b6", icon: "🐾" },
          saver: { label: "SAVER", color: "#22c55e", icon: "💰" },
          black: { label: "BLACK", color: "#a3a3a3", icon: "💎" },
          scooty: { label: "SCOOTY", color: "#fb923c", icon: "🛵" },
          book_any: { label: "BOOK ANY", color: "#eab308", icon: "⚡🚗" },
        };

        const paxCount = Number(data.passengers || 1);
        const categories = [
          { id: "all", label: "All Types", icon: "🌐" },
          { id: "auto", label: "Auto", icon: "🛺" },
          { id: "book_any", label: "Book Any", icon: "⚡🚗" },
          { id: "cab", label: "Cab", icon: "🚗" },
          { id: "ac_cab", label: "AC Cab", icon: "❄️" },
          ...(paxCount <= 1 ? [
            { id: "bike", label: "Bike", icon: "🏍️" },
            { id: "scooty", label: "Scooty", icon: "🛵" },
          ] : []),
          { id: "priority", label: "Priority", icon: "⚡" },
          { id: "black", label: "Black", icon: "💎" },
          { id: "pet", label: "Pet", icon: "🐾" },
          { id: "saver", label: "Saver", icon: "💰" },
          { id: "rental", label: "Hourly", icon: "⏱️" },
          { id: "parcel", label: "Parcel", icon: "📦" },
          { id: "other", label: "Other", icon: "🚙" },
        ];

        const providerOptions = [
          { id: "all", label: "All Providers", icon: "🌐", color: m.color },
          { id: "namma_yatri", label: "Namma Yatri", icon: "🛺", color: "#eab308" },
          { id: "ola", label: "Ola", icon: "🚗", color: "#84cc16" },
          { id: "uber", label: "Uber", icon: "🚗", color: "#e2e8f0" },
          { id: "rapido", label: "Rapido", icon: "🏍️", color: "#ea580c" },
        ];

        const filteredEsts = data.all_estimates.filter(est => {
          const matchesType = cabFilter === "all" || getVehicleCategory(est) === cabFilter;
          const matchesProvider = cabProviderFilter === "all" || est.provider_key === cabProviderFilter;
          return matchesType && matchesProvider;
        });

        return (
          <div onClick={e => e.stopPropagation()} style={{
            padding: "14px 18px",
            borderTop: `1px solid ${C.border}`,
            background: C.bg + "55",
          }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 6, letterSpacing: "0.05em" }}>
              AVAILABLE VEHICLES & PROVIDERS
            </div>
            <div style={{ fontSize: 11, color: C.yellow, background: C.yellow + "14", padding: "6px 10px", borderRadius: 8, border: `1px solid ${C.yellow}33`, marginBottom: 10 }}>
              ℹ️ Estimated fare — Actual pricing may vary based on demand. Check official app for exact fare.
            </div>


            {/* Category Filter Pills */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 6, marginBottom: 8, scrollbarWidth: "none" }}>
              {categories.map(cat => {
                const count = data.all_estimates.filter(est =>
                  (cat.id === "all" || getVehicleCategory(est) === cat.id) &&
                  (cabProviderFilter === "all" || est.provider_key === cabProviderFilter)
                ).length;

                if (count === 0 && cat.id !== "all") return null; // hide empty categories

                const isCatActive = cabFilter === cat.id;
                return (
                  <button
                    key={cat.id}
                    onClick={() => setCabFilter(cat.id)}
                    style={{
                      background: isCatActive ? m.color + "22" : C.surface,
                      border: `1.5px solid ${isCatActive ? m.color : C.border2}`,
                      borderRadius: 20,
                      padding: "6px 12px",
                      color: isCatActive ? m.color : C.muted,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      transition: "all 0.15s",
                      fontFamily: "inherit"
                    }}
                  >
                    <span>{cat.icon}</span>
                    <span>{cat.label}</span>
                    <span style={{
                      fontSize: 9,
                      background: isCatActive ? m.color + "44" : C.border2,
                      color: isCatActive ? m.color : C.muted,
                      borderRadius: 10,
                      padding: "1px 5px",
                      marginLeft: 2
                    }}>{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Provider Filter Pills */}
            <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10, marginBottom: 12, scrollbarWidth: "none" }}>
              {providerOptions.map(prov => {
                const count = data.all_estimates.filter(est =>
                  (prov.id === "all" || est.provider_key === prov.id) &&
                  (cabFilter === "all" || getVehicleCategory(est) === cabFilter)
                ).length;

                if (count === 0 && prov.id !== "all") return null;

                const isProvActive = cabProviderFilter === prov.id;
                const activeColor = prov.color;
                return (
                  <button
                    key={prov.id}
                    onClick={() => setCabProviderFilter(prov.id)}
                    style={{
                      background: isProvActive ? activeColor + "22" : C.surface,
                      border: `1.5px solid ${isProvActive ? activeColor : C.border2}`,
                      borderRadius: 20,
                      padding: "6px 12px",
                      color: isProvActive ? activeColor : C.muted,
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      whiteSpace: "nowrap",
                      display: "flex",
                      alignItems: "center",
                      gap: 4,
                      transition: "all 0.15s",
                      fontFamily: "inherit"
                    }}
                  >
                    <span>{prov.icon}</span>
                    <span>{prov.label}</span>
                    <span style={{
                      fontSize: 9,
                      background: isProvActive ? activeColor + "44" : C.border2,
                      color: isProvActive ? activeColor : C.muted,
                      borderRadius: 10,
                      padding: "1px 5px",
                      marginLeft: 2
                    }}>{count}</span>
                  </button>
                );
              })}
            </div>

            {/* Vehicle List */}
            <div style={{ display: "grid", gridTemplateColumns: "1fr", gap: 8, maxHeight: 300, overflowY: "auto", paddingRight: 4 }}>
              {filteredEsts.length > 0 ? (
                filteredEsts.map((est, index) => {
                  const isVehSelected = selectedCabVehicle &&
                    selectedCabVehicle.provider_key === est.provider_key &&
                    selectedCabVehicle.vehicle_key === est.vehicle_key;

                  const pStyle = PROVIDER_STYLES[est.provider_key] || { bg: C.surface, text: C.text, label: est.provider };

                  const isUnavailable = est.is_vehicle_available === false;
                  const vcat = getVehicleCategory(est);
                  const specialBadge = SPECIAL_BADGES[vcat] || null;

                  return (
                    <button
                      key={index}
                      onClick={() => {
                        if (isUnavailable) return;
                        setSelectedCabVehicle(est);
                        onSelect("cab");
                      }}
                      style={{
                        position: "relative",
                        background: isUnavailable ? C.surface + "88" : isVehSelected ? C.surface : C.card,
                        border: `2px solid ${isUnavailable ? C.border : isVehSelected ? m.color : C.border}`,
                        borderRadius: 12,
                        padding: "12px 14px",
                        textAlign: "left",
                        cursor: isUnavailable ? "not-allowed" : "pointer",
                        width: "100%",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        transition: "all 0.15s",
                        opacity: isUnavailable ? 0.55 : 1,
                        boxShadow: isVehSelected ? `0 4px 16px ${m.color}15` : "none",
                        fontFamily: "inherit"
                      }}
                    >
                      {/* Left details */}
                      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                        <div style={{
                          fontSize: 24,
                          width: 42,
                          height: 42,
                          background: isVehSelected ? m.color + "18" : C.surface,
                          borderRadius: 10,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          border: `1px solid ${isVehSelected ? m.color + "44" : C.border2}`,
                          filter: isUnavailable ? "grayscale(1)" : "none"
                        }}>
                          {est.icon || "🚗"}
                        </div>
                        <div>
                          <div style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
                            <span style={{ fontSize: 13, fontWeight: 800, color: isUnavailable ? C.muted : C.text }}>{est.vehicle_name}</span>
                            {/* Provider badge */}
                            <span style={{
                              fontSize: 9,
                              background: pStyle.bg,
                              color: pStyle.text,
                              padding: "1px 6px",
                              borderRadius: 4,
                              fontWeight: 700,
                              letterSpacing: "0.03em",
                              opacity: isUnavailable ? 0.6 : 1
                            }}>{pStyle.label.toUpperCase()}</span>
                            {/* Special type badge (Priority / Hourly / Parcel) */}
                            {specialBadge && (
                              <span style={{
                                fontSize: 9,
                                background: specialBadge.color + "22",
                                color: specialBadge.color,
                                border: `1px solid ${specialBadge.color}44`,
                                padding: "1px 6px",
                                borderRadius: 4,
                                fontWeight: 700,
                                letterSpacing: "0.03em"
                              }}>{specialBadge.icon} {specialBadge.label}</span>
                            )}
                            {/* Unavailable badge (like real Ola app) */}
                            {isUnavailable && (
                              <span style={{
                                fontSize: 9,
                                background: "#ef444422",
                                color: "#ef4444",
                                border: "1px solid #ef444440",
                                padding: "1px 6px",
                                borderRadius: 4,
                                fontWeight: 700,
                                letterSpacing: "0.04em"
                              }}>UNAVAILABLE</span>
                            )}
                          </div>
                          <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                            {est.description || "Door-to-door ride"} · 👥 {est.capacity || 4}
                          </div>
                        </div>
                      </div>

                      {/* Right details */}
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        {isUnavailable ? (
                          <div style={{ fontSize: 12, color: C.muted, fontWeight: 700 }}>—</div>
                        ) : (
                          <>
                            <div style={{ fontSize: 15, fontWeight: 900, color: isVehSelected ? m.color : C.text }}>
                              {est.rental
                                ? `Est. ₹${est.cost}/hr`
                                : est.cost_max && est.cost_max > est.cost
                                  ? `Est. ₹${est.cost} – ₹${est.cost_max}`
                                  : `Est. ₹${est.cost}`}
                            </div>
                            <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                              {est.rental ? "Per package" : `⏱ ${est.time} min`}
                            </div>
                          </>
                        )}
                      </div>
                    </button>
                  );
                })
              ) : (
                <div style={{ padding: "20px 0", textAlign: "center", color: C.muted, fontSize: 12 }}>
                  No options available in this category.
                </div>
              )}
            </div>
          </div>
        );
      })()}

      {/* Multimodal options section - only visible when selected and modeKey is multimodal */}
      {(() => {
        if (modeKey !== "multimodal" || !isSelected || !data.all_options) return null;

        return (
          <div style={{ padding: "0 14px 14px", borderTop: `1px solid ${C.border}`, background: C.bg + "44" }}>
            <div style={{ padding: "12px 4px 8px", fontSize: 11, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em" }}>
              Select Travel Option Combo:
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 280, overflowY: "auto", paddingRight: 4 }}>
              {data.all_options.map((opt, oidx) => {
                const isOptSelected = selectedMultimodalOption && selectedMultimodalOption.combination_type === opt.combination_type;
                return (
                  <button
                    key={oidx}
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedMultimodalOption(opt);
                    }}
                    style={{
                      background: isOptSelected ? m.color + "14" : C.surface,
                      border: `1.5px solid ${isOptSelected ? m.color : C.border2}`,
                      borderRadius: 10,
                      padding: "10px 14px",
                      textAlign: "left",
                      width: "100%",
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      transition: "all 0.15s",
                      boxShadow: isOptSelected ? `0 4px 16px ${m.color}15` : "none",
                      fontFamily: "inherit",
                      cursor: "pointer"
                    }}
                  >
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 800, color: isOptSelected ? m.color : C.text }}>
                        {opt.combination_label}
                      </div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                        {opt.route_summary}
                      </div>
                    </div>
                    <div style={{ textAlign: "right" }}>
                      <div style={{ fontSize: 14, fontWeight: 900, color: isOptSelected ? m.color : C.text }}>₹{opt.cost}</div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>⏱ {opt.time} min</div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Tabs (Detail Page only so overview cards stay compact & single-screen) */}
      {isDetailView && (
      <div onClick={e => e.stopPropagation()} style={{ borderTop: `1px solid ${C.border}` }}>
        <div style={{ display: "flex" }}>
          {[{ id: "segments", l: "🗂 Segments" }, { id: "stops", l: "🚏 Stops" }, { id: "guide", l: "📋 Guide" }].map(t => (
            <button key={t.id} onClick={() => setTab(tab === t.id ? null : t.id)} style={{
              flex: 1, padding: "9px 4px", background: tab === t.id ? m.color + "18" : "transparent",
              border: "none", borderBottom: tab === t.id ? `2px solid ${m.color}` : "2px solid transparent",
              color: tab === t.id ? m.color : C.muted, fontSize: 11, fontWeight: 700,
              cursor: "pointer", fontFamily: "inherit",
            }}>{t.l}</button>
          ))}
        </div>

        {tab === "segments" && data.segments && (
          <div style={{ padding: "14px 18px" }}>
            {data.segments.map((seg, i) => (
              <div key={i}>
                {i > 0 && <div style={{ display: "flex", alignItems: "center", gap: 6, margin: "8px 0", color: C.muted, fontSize: 11 }}><Ic n="transfer" s={11} c={C.muted} /> Transfer at {data.segments[i - 1].to}</div>}
                <div style={{ background: C.surface, borderRadius: 10, padding: "10px 12px", border: `1px solid ${C.border}` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 5 }}>
                    <Pill color={m.color}>{seg.route}</Pill>
                    <span style={{ fontSize: 11, color: C.muted }}>{seg.from} → {seg.to}</span>
                  </div>
                  <div style={{ display: "flex", gap: 12, fontSize: 12, color: C.muted, flexWrap: "wrap" }}>
                    <span>🕐 {seg.departure}–{seg.arrival}</span>
                    <span>⏱ {seg.duration} min</span>
                    <span>📍 {seg.distance} km</span>
                    <span>₹{seg.fare}</span>
                    {seg.stops?.length > 0 && <span>{seg.stops.length} stops</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === "stops" && (
          <div style={{ padding: "14px 18px", maxHeight: 280, overflowY: "auto" }}>
            {data.segments?.map((seg, i) => (
              <div key={i} style={{ marginBottom: i < data.segments.length - 1 ? 16 : 0 }}>
                {data.segments.length > 1 && <div style={{ marginBottom: 8 }}><Pill color={m.color} small>{seg.route}</Pill></div>}
                <StopTimeline stops={seg.stops?.length > 0 ? seg.stops : [seg.from, seg.to]} color={m.color} />
              </div>
            ))}
          </div>
        )}

        {tab === "guide" && (
          <div style={{ padding: "14px 18px" }}>
            <TravelGuide guide={data.guide} color={m.color} />
          </div>
        )}
      </div>
      )}
      </div>

      {/* Select bar */}
      {!isDetailView && (
        <div style={{ background: isSelected ? m.color : m.bg, padding: "8px 14px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6, transition: "all 0.18s" }}>
          <span style={{ fontSize: 11.5, fontWeight: 800, color: isSelected ? "white" : m.color, display: "inline-flex", alignItems: "center", gap: 5 }}>
            {isSelected && <Ic n="check" s={12} c="white" />}
            Open {m.short || m.label} Details →
          </span>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   COMPARE TABLE
───────────────────────────────────────────────────────────── */
function CompareTable({ results }) {
  const modes = Object.keys(results).filter(m => results[m]?.available && results[m]?.operational !== false && results[m]?.service_status !== "closed");
  const rows = [
    { label: "Duration", key: "time", lower: true, fmt: v => `${v} min` },
    { label: "Cost", key: "cost", lower: true, fmt: v => `₹${v}` },
    { label: "Transfers", key: "transfers", lower: true, fmt: v => `${v}` },
    { label: "Distance", key: "distance", lower: true, fmt: v => `${v} km` },
    { label: "Departs", key: "departure", lower: false, fmt: v => v },
    { label: "Arrives", key: "arrival", lower: false, fmt: v => v },
  ];
  return (
    <div style={{ background: C.card, borderRadius: 16, overflow: "hidden", border: `1px solid ${C.border}` }}>
      <table style={{ width: "100%", borderCollapse: "collapse" }}>
        <thead>
          <tr style={{ background: C.surface }}>
            <th style={{ padding: "12px 16px", textAlign: "left", fontSize: 11, color: C.muted, fontWeight: 700 }}>CRITERIA</th>
            {modes.map(m => (
              <th key={m} style={{ padding: "12px 16px", textAlign: "center" }}>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                  <div style={{ width: 30, height: 30, borderRadius: 8, background: MC[m].bg, border: `1px solid ${MC[m].color}44`, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Ic n={MC[m].icon} s={14} c={MC[m].color} />
                  </div>
                  <span style={{ fontSize: 10, fontWeight: 800, color: MC[m].color }}>{MC[m].short}</span>
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(row => {
            const vals = modes.map(m => results[m][row.key]);
            const numVals = vals.filter(v => typeof v === "number");
            const best = row.lower && numVals.length ? Math.min(...numVals) : null;
            return (
              <tr key={row.key} style={{ borderBottom: `1px solid ${C.border}` }}>
                <td style={{ padding: "11px 16px", fontSize: 12, color: C.muted, fontWeight: 600 }}>{row.label}</td>
                {modes.map(m => {
                  const v = results[m][row.key];
                  const isBest = typeof v === "number" && v === best;
                  return (
                    <td key={m} style={{ padding: "11px 16px", textAlign: "center", fontSize: 13, fontWeight: isBest ? 800 : 500, color: isBest ? MC[m].color : C.text }}>
                      {row.fmt(v)}{isBest && " ★"}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   DASHBOARD
───────────────────────────────────────────────────────────── */
function Dashboard({ token, username, onPlan, onSelectRoute, onLogout, garageOpen, setGarageOpen, gloveboxOpen, setGloveboxOpen, onRefreshVehicles, mapStyle, setMapStyle, useOsm, setUseOsm, stops, setShowWeatherModal, setShowStopsInfo, setShowSettings, isMobile = false, dashView, setDashView }) {
  const [internalView, setInternalView] = useState("home");
  const activeView = dashView !== undefined ? dashView : internalView;
  const setActiveView = (v) => {
    if (setDashView) setDashView(v);
    setInternalView(v);
  };

  useEffect(() => {
    if (garageOpen) {
      setActiveView("my_garage");
    }
  }, [garageOpen]);

  useEffect(() => {
    if (gloveboxOpen) {
      setActiveView("digital_glovebox");
    }
  }, [gloveboxOpen]);

  const handleBackToHome = () => {
    setActiveView("home");
    if (setGarageOpen) setGarageOpen(false);
    if (setGloveboxOpen) setGloveboxOpen(false);
  };

  const getGreeting = () => {
    const hr = new Date().getHours();
    if (hr < 12) return "Good Morning";
    if (hr < 17) return "Good Afternoon";
    return "Good Evening";
  };

  const [data, setData] = useState({ stats: [], recent: [], saved: [] });
  const [vehicles, setVehicles] = useState([]);
  const [showBicyclePopup, setShowBicyclePopup] = useState(false);
  const [showLiveMapModal, setShowLiveMapModal] = useState(false);
  const [showFareGuideModal, setShowFareGuideModal] = useState(false);
  const [showSearchSavedRoutesModal, setShowSearchSavedRoutesModal] = useState(false);
  const [showRouteLookupJourneyModal, setShowRouteLookupJourneyModal] = useState(false);

  useEffect(() => {
    if (garageOpen) {
      const hasBicycle = (vehicles || []).some(v => v.name.toLowerCase() === "bicycle");
      if (!hasBicycle) {
        setShowBicyclePopup(true);
      }
    }
  }, [garageOpen, vehicles]);
  const [documents, setDocuments] = useState([]);
  const [docQuota, setDocQuota] = useState(null);
  const [loading, setLoading] = useState(true);

  // Vehicle form state
  const [vname, setVname] = useState("");
  const [vfuel, setVfuel] = useState("Petrol");
  const [veff, setVeff] = useState("");
  const [showVehDropdown, setShowVehDropdown] = useState(false);
  const [vehHighlightIndex, setVehHighlightIndex] = useState(-1);

  const matchingVehicles = useMemo(() => {
    const q = (vname || "").trim().toLowerCase();
    if (!q) {
      // Default suggested popular vehicles
      return POPULAR_VEHICLES.filter(v => 
        ["Toyota Innova Hycross Hybrid", "Toyota Fortuner", "Maruti Suzuki Swift", "Hyundai Creta", "Tata Nexon EV", "Mahindra Thar", "Honda City", "Honda Activa 6G", "Ather 450X EV", "Royal Enfield Classic 350"].includes(v.name)
      );
    }
    return POPULAR_VEHICLES.filter(v => 
      v.name.toLowerCase().includes(q) ||
      v.fuel.toLowerCase().includes(q) ||
      (v.brand && v.brand.toLowerCase().includes(q))
    ).slice(0, 12);
  }, [vname]);

  const handleSelectPresetVehicle = (v) => {
    setVname(v.name);
    setVfuel(v.fuel);
    setVeff(v.eff.toString());
    setShowVehDropdown(false);
    setVehHighlightIndex(-1);
  };

  const handleVehInputKeyDown = (e) => {
    if (!showVehDropdown || matchingVehicles.length === 0) {
      if (e.key === "ArrowDown") {
        setShowVehDropdown(true);
      }
      return;
    }
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setVehHighlightIndex(prev => (prev + 1) % matchingVehicles.length);
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setVehHighlightIndex(prev => (prev <= 0 ? matchingVehicles.length - 1 : prev - 1));
    } else if (e.key === "Enter") {
      if (vehHighlightIndex >= 0 && vehHighlightIndex < matchingVehicles.length) {
        e.preventDefault();
        handleSelectPresetVehicle(matchingVehicles[vehHighlightIndex]);
      }
    } else if (e.key === "Escape") {
      setShowVehDropdown(false);
    }
  };

  // Document form state
  const [docType, setDocType] = useState("Driving License");
  const [docNum, setDocNum] = useState("");
  const [docExpiry, setDocExpiry] = useState("");
  const [docFile, setDocFile] = useState(null);
  const [previewDoc, setPreviewDoc] = useState(null);



  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const [dash, vehs, docs, quota] = await Promise.all([
        apiGetDashboard(token),
        apiGetVehicles(token),
        apiGetDocuments(token),
        apiGetDocumentQuota(token)
      ]);
      setData(dash);
      setVehicles(vehs);
      setDocuments(docs);
      if (quota) setDocQuota(quota);
    } catch (e) {
      console.error("Error loading dashboard data:", e);
      if (e.message === "Unauthorized" && onLogout) {
        onLogout();
      }
    } finally {
      setLoading(false);
    }
  }, [token, onLogout]);

  useEffect(() => {
    if (token) loadData();
  }, [token, loadData]);

  const handleAddVehicle = async (e) => {
    e.preventDefault();
    if (!vname.trim() || !veff) return;
    try {
      await apiAddVehicle(token, {
        name: vname.trim(),
        fuel_type: vfuel,
        efficiency: parseFloat(veff)
      });
      setVname("");
      setVeff("");
      setGarageOpen(false);
      const vehs = await apiGetVehicles(token);
      setVehicles(vehs);
      if (onRefreshVehicles) onRefreshVehicles();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteVehicle = async (id) => {
    if (!confirm("Are you sure you want to delete this vehicle?")) return;
    try {
      await apiDeleteVehicle(token, id);
      setVehicles(vehicles.filter(v => v.id !== id));
      if (onRefreshVehicles) onRefreshVehicles();
    } catch (err) {
      alert(err.message);
    }
  };

  const handleAddDocument = async (e) => {
    e.preventDefault();
    if (!docNum.trim() || !docExpiry || !docFile) {
      alert("Please fill all document fields and select a file.");
      return;
    }
    try {
      const formData = new FormData();
      formData.append("doc_type", docType);
      formData.append("doc_number", docNum);
      formData.append("expiry_date", docExpiry);
      formData.append("file", docFile);

      await apiAddDocument(token, formData);
      setDocNum("");
      setDocExpiry("");
      setDocFile(null);
      setGloveboxOpen(false);

      const fileInput = document.getElementById("doc-file-input");
      if (fileInput) fileInput.value = "";

      const [docs, quota] = await Promise.all([
        apiGetDocuments(token),
        apiGetDocumentQuota(token)
      ]);
      setDocuments(docs);
      if (quota) setDocQuota(quota);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteDocument = async (id) => {
    if (!confirm("Are you sure you want to delete this document?")) return;
    try {
      await apiDeleteDocument(token, id);
      setDocuments(documents.filter(d => d.id !== id));
      const quota = await apiGetDocumentQuota(token);
      if (quota) setDocQuota(quota);
    } catch (err) {
      alert(err.message);
    }
  };

  const handleDeleteSavedRoute = async (id) => {
    if (!confirm("Are you sure you want to delete this saved route?")) return;
    try {
      await apiDeleteJourney(token, id);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  const getDocExpiryStatus = (expiryStr) => {
    if (!expiryStr) return { label: "No Date", color: C.muted };
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryStr);
    expiry.setHours(0, 0, 0, 0);

    if (expiry < today) {
      return { label: "Expired", color: C.red };
    }

    const diffTime = expiry - today;
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    if (diffDays <= 30) {
      return { label: `Expiring in ${diffDays}d`, color: C.yellow };
    }

    return { label: "Valid", color: C.green };
  };

  if (loading) {
    return (
      <div style={{ display: "flex", alignItems: "center", justifyContent: "center", minHeight: 300, color: C.muted, flexDirection: "column", gap: 10 }}>
        <div style={{ width: 28, height: 28, borderRadius: "50%", border: `3px solid ${C.accent}`, borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
        <div style={{ fontSize: 13 }}>Loading your profile...</div>
      </div>
    );
  }

  const displayStats = (() => {
    const completedCount = data.total_completed ?? Number(data.stats?.[0]?.val || 0);
    const totalSpent = data.total_spent ?? 0;
    const rawTime = data.stats?.[2]?.val || "0 hr";
    const co2Saved = data.total_co2_saved ?? 0;
    return [
      { label: "Completed Rides", val: String(completedCount), sub: "GPS-verified trips", icon: "check", color: "#10b981", bg: "rgba(16, 185, 129, 0.08)" },
      { label: "Amount Spent", val: `₹${totalSpent}`, sub: "By selected mode", icon: "bolt", color: "#7c3aed", bg: "rgba(124, 58, 237, 0.08)" },
      { label: "Time saved", val: rawTime, sub: "GPS-completed trips", icon: "clock", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.08)" },
      { label: "CO₂ saved", val: `${co2Saved} kg`, sub: "Public transit impact", icon: "compass", color: "#06b6d4", bg: "rgba(6, 182, 212, 0.08)" }
    ];
  })();

  return (
    <div style={{ fontFamily: "inherit", width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
      {/* ─────────────────────────────────────────────────────────────
          1-PAGE NON-SCROLLABLE HOME DASHBOARD
      ───────────────────────────────────────────────────────────── */}
      {activeView === "home" && (
        <div style={{ display: "flex", flexDirection: "column", gap: isMobile ? 12 : 18, width: "100%", maxWidth: "100%", boxSizing: "border-box" }}>
          {/* Visual Welcome Banner */}
          <div style={{
            background: currentTheme === 'light' 
              ? "linear-gradient(135deg, #eae8ff 0%, #f5e8ff 100%)" 
              : "linear-gradient(135deg, #17122a 0%, #1e102d 100%)",
            border: `1px solid ${C.border}`,
            borderRadius: isMobile ? 18 : 22,
            padding: isMobile ? "16px 14px" : "20px 28px",
            position: "relative",
            overflow: "hidden",
            minHeight: isMobile ? 90 : 100,
            boxShadow: "rgba(0, 0, 0, 0.02) 0 8px 24px"
          }}>
            {/* Background Vidhana Soudha Cityscape blending on the right */}
            <div style={{
              position: "absolute",
              right: 0,
              bottom: 0,
              height: "100%",
              width: isMobile ? "32%" : "38%",
              opacity: isMobile ? 0.2 : 0.85,
              pointerEvents: "none",
              zIndex: 1
            }}>
              <img src={heroImg} alt="Bengaluru Landmarks" style={{ width: "100%", height: "100%", objectFit: "contain", objectPosition: "right bottom" }} />
            </div>

            {/* Content Layer above the image */}
            <div style={{
              zIndex: 10,
              position: "relative",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: isMobile ? "wrap" : "nowrap",
              gap: isMobile ? 12 : 20,
              width: "100%"
            }}>
              <div style={{ minWidth: 0, flex: 1 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
                  <h1 style={{ fontSize: isMobile ? 18 : 26, fontWeight: 900, color: C.text, margin: 0, letterSpacing: "-0.03em", whiteSpace: "nowrap" }}>
                    {getGreeting()}, {username || "Traveler"}! 👋
                  </h1>
                  {/* Beside the greeting and above the image on desktop */}
                  {!isMobile && (
                    <button
                      onClick={onPlan}
                      style={{
                        zIndex: 20,
                        background: "linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)",
                        color: "#ffffff",
                        border: "none",
                        borderRadius: 14,
                        padding: "10px 22px",
                        fontSize: 13.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        boxShadow: "0 6px 20px rgba(124, 58, 237, 0.35)",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 8,
                        fontFamily: "inherit",
                        transition: "all 0.2s ease",
                        flexShrink: 0
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.transform = "translateY(-2px)";
                        e.currentTarget.style.boxShadow = "0 10px 26px rgba(124, 58, 237, 0.5)";
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.transform = "none";
                        e.currentTarget.style.boxShadow = "0 6px 20px rgba(124, 58, 237, 0.35)";
                      }}
                    >
                      <span>🚀 Plan Journey</span>
                      <span style={{ fontSize: 15 }}>→</span>
                    </button>
                  )}
                </div>
                <p style={{ color: C.muted, fontSize: isMobile ? 11.5 : 13, fontWeight: 600, margin: "6px 0 0 0" }}>
                  Welcome to BengaluruGo · Unified Multi-Modal Transit Guide
                </p>
              </div>

              {/* Mobile button placed above the image */}
              {isMobile && (
                <div style={{ width: "100%", zIndex: 20 }}>
                  <button
                    onClick={onPlan}
                    style={{
                      width: "100%",
                      background: "linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: 12,
                      padding: "10px 16px",
                      fontSize: 13,
                      fontWeight: 800,
                      cursor: "pointer",
                      boxShadow: "0 6px 16px rgba(124, 58, 237, 0.35)",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      gap: 8,
                      fontFamily: "inherit"
                    }}
                  >
                    <span>🚀 Plan Journey</span>
                    <span style={{ fontSize: 15 }}>→</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Stats Cards Row */}
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(4, 1fr)", gap: isMobile ? 10 : 16 }}>
            {displayStats.map((s) => (
              <div 
                key={s.label} 
                style={{ 
                  background: C.card, 
                  border: `1px solid ${C.border}`, 
                  borderRadius: 16, 
                  padding: isMobile ? "10px 12px" : "12px 18px", 
                  boxShadow: "rgba(0, 0, 0, 0.01) 0 6px 16px",
                  display: "flex",
                  alignItems: "center",
                  gap: isMobile ? 10 : 14
                }}
              >
                <div style={{ 
                  width: isMobile ? 32 : 38, 
                  height: isMobile ? 32 : 38, 
                  borderRadius: "50%", 
                  background: s.bg,
                  display: "flex", 
                  alignItems: "center", 
                  justifyContent: "center",
                  flexShrink: 0
                }}>
                  <Ic n={s.icon} s={isMobile ? 14 : 16} c={s.color} sw={2.2} />
                </div>
                <div>
                  <div style={{ fontSize: isMobile ? 16 : 20, fontWeight: 900, color: C.text, lineHeight: "1.15" }}>{s.val}</div>
                  <div style={{ fontSize: isMobile ? 10.5 : 12, fontWeight: 700, color: C.text, marginTop: 2 }}>{s.label}</div>
                  <div style={{ fontSize: 9, color: C.muted, fontWeight: 600 }}>{s.sub}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Spend & Completed Rides by Mode Breakdown (GPS-Verified Journeys Only) */}
          <div style={{
            background: C.card,
            border: `1.5px solid ${C.border}`,
            borderRadius: 18,
            padding: isMobile ? "12px 14px" : "14px 18px",
            display: "flex",
            flexDirection: "column",
            gap: 10
          }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div style={{ fontSize: 12.5, fontWeight: 900, color: C.text }}>
                🛰️ Spend by Transport Mode ({data.total_completed || 0} GPS-Completed {(data.total_completed || 0) === 1 ? "Journey" : "Journeys"})
              </div>
              <span style={{ fontSize: 11, fontWeight: 800, color: "#10b981", background: "rgba(16, 185, 129, 0.12)", padding: "3px 10px", borderRadius: 999 }}>
                Total Spent: ₹{data.total_spent || 0}
              </span>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
              {[
                { k: "bmtc", l: "🚌 BMTC", c: "#f97316" },
                { k: "metro", l: "🚇 Metro", c: "#8b5cf6" },
                { k: "cab", l: "🚕 Cab/Auto", c: "#f59e0b" },
                { k: "car", l: "🚘 Own Vehicle", c: "#10b981" },
                { k: "multimodal", l: "🔀 Multimodal", c: "#ec4899" },
                { k: "walk", l: "🚶 Walk", c: "#06b6d4" },
              ].map((m) => {
                const spent = (data.spent_by_mode || {})[m.k] || 0;
                const rides = (data.completed_by_mode || {})[m.k] || 0;
                return (
                  <div key={m.k} style={{
                    flex: "1 1 130px",
                    borderRadius: 12,
                    padding: "8px 10px",
                    background: C.surface,
                    border: `1px solid ${rides > 0 ? m.c + "55" : C.border}`,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 6
                  }}>
                    <div>
                      <div style={{ fontSize: 11, fontWeight: 800, color: C.text }}>{m.l}</div>
                      <div style={{ fontSize: 10, color: C.muted }}>{rides} {rides === 1 ? "trip" : "trips"}</div>
                    </div>
                    <div style={{ fontSize: 12.5, fontWeight: 900, color: rides > 0 ? m.c : C.muted }}>₹{spent}</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 6 Feature Launch Buttons / Cards */}
          <div style={{
            display: "grid",
            gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(3, 1fr)",
            gap: isMobile ? 12 : 16,
            width: "100%",
            boxSizing: "border-box"
          }}>
            {[
              {
                id: "recent_searches",
                title: "Recent Searches",
                desc: "Revisit your recent routes & travel queries",
                icon: "clock",
                color: "#7c3aed",
                bg: "rgba(124, 58, 237, 0.08)",
                badge: `${data.recent?.length || 0} Searches`,
                onClick: () => setActiveView("recent_searches")
              },
              {
                id: "saved_places",
                title: "Saved Places",
                desc: "Bookmarks, frequent trips & saved stops",
                icon: "star",
                color: "#f59e0b",
                bg: "rgba(245, 158, 11, 0.08)",
                badge: `${data.saved?.length || 0} Saved`,
                onClick: () => setActiveView("saved_places")
              },
              {
                id: "my_garage",
                title: "My Garage",
                desc: "Personal vehicles, mileage & fuel cost calculator",
                icon: "car",
                color: "#10b981",
                bg: "rgba(16, 185, 129, 0.08)",
                badge: `${vehicles.length} Vehicle${vehicles.length === 1 ? '' : 's'}`,
                onClick: () => setActiveView("my_garage")
              },
              {
                id: "digital_glovebox",
                title: "Digital Glovebox",
                desc: "Secure DL, RC, insurance & PUC documents",
                icon: "folder",
                color: "#3b82f6",
                bg: "rgba(59, 130, 246, 0.08)",
                badge: `${documents.length} Doc${documents.length === 1 ? '' : 's'}`,
                onClick: () => setActiveView("digital_glovebox")
              },
              {
                id: "quick_actions",
                title: "Quick Actions",
                desc: "Live map, fare charts, weather & transit alerts",
                icon: "now",
                color: "#ec4899",
                bg: "rgba(236, 72, 153, 0.08)",
                badge: "Live Tools",
                onClick: () => setActiveView("quick_actions")
              },
              {
                id: "settings",
                title: "Settings",
                desc: "Themes, audio guidance & routing preferences",
                icon: "settings",
                color: "#8b5cf6",
                bg: "rgba(139, 92, 246, 0.08)",
                badge: "Configure",
                onClick: () => setShowSettings(true)
              }
            ].map(feat => (
              <button
                key={feat.id}
                onClick={feat.onClick}
                style={{
                  background: C.card,
                  border: `1.5px solid ${C.border}`,
                  borderRadius: isMobile ? 16 : 18,
                  padding: isMobile ? "14px 12px" : "18px 20px",
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  textAlign: "left",
                  cursor: "pointer",
                  fontFamily: "inherit",
                  boxShadow: "rgba(0, 0, 0, 0.01) 0 6px 18px",
                  transition: "all 0.2s cubic-bezier(0.16, 1, 0.3, 1)",
                  minHeight: isMobile ? 110 : 126
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = "translateY(-3px)";
                  e.currentTarget.style.borderColor = feat.color + "55";
                  e.currentTarget.style.boxShadow = `0 10px 24px ${feat.color}18`;
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = "none";
                  e.currentTarget.style.borderColor = C.border;
                  e.currentTarget.style.boxShadow = "rgba(0, 0, 0, 0.01) 0 6px 18px";
                }}
              >
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%", marginBottom: 10 }}>
                  <div style={{
                    width: isMobile ? 34 : 40,
                    height: isMobile ? 34 : 40,
                    borderRadius: 12,
                    background: feat.bg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}>
                    <Ic n={feat.icon} s={isMobile ? 16 : 18} c={feat.color} sw={2.2} />
                  </div>
                  <span style={{
                    fontSize: 10.5,
                    fontWeight: 700,
                    color: feat.color,
                    background: feat.bg,
                    padding: "3px 8px",
                    borderRadius: 12
                  }}>
                    {feat.badge}
                  </span>
                </div>

                <div>
                  <div style={{
                    fontSize: isMobile ? 13.5 : 15,
                    fontWeight: 800,
                    color: C.text,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between"
                  }}>
                    <span>{feat.title}</span>
                    <span style={{ fontSize: 13, color: feat.color }}>→</span>
                  </div>
                  <div style={{
                    fontSize: isMobile ? 11 : 12,
                    color: C.muted,
                    marginTop: 3,
                    fontWeight: 500,
                    lineHeight: 1.35
                  }}>
                    {feat.desc}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          FRESH PAGE 1: RECENT SEARCHES
      ───────────────────────────────────────────────────────────── */}
      {activeView === "recent_searches" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={handleBackToHome}
                style={{
                  background: C.dim,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 12,
                  padding: "8px 14px",
                  color: C.text,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                <span>←</span> Back to Home
              </button>
              <div>
                <h2 style={{ fontSize: isMobile ? 18 : 24, fontWeight: 900, color: C.text, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Ic n="clock" s={20} c="#7c3aed" sw={2.2} /> Recent Searches
                </h2>
                <p style={{ fontSize: 12, color: C.muted, margin: "2px 0 0 0" }}>
                  Revisit past searches or start a new route calculation
                </p>
              </div>
            </div>
            <button
              onClick={onPlan}
              style={{
                background: "linear-gradient(135deg, #7c3aed, #9333ea)",
                color: "#fff",
                border: "none",
                borderRadius: 12,
                padding: "8px 16px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit"
              }}
            >
              + Plan New Route
            </button>
          </div>

          {data.recent && data.recent.length > 0 ? (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: 14 }}>
              {data.recent.map((r, i) => (
                <div
                  key={r.id || i}
                  onClick={() => onSelectRoute(r.from, r.to)}
                  style={{
                    background: C.card,
                    border: `1.5px solid ${C.border}`,
                    borderRadius: 16,
                    padding: "16px 18px",
                    cursor: "pointer",
                    transition: "all 0.2s ease",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 14
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.borderColor = "#7c3aed66";
                    e.currentTarget.style.boxShadow = "0 8px 20px rgba(124, 58, 237, 0.1)";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = C.border;
                    e.currentTarget.style.boxShadow = "none";
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
                    <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(124, 58, 237, 0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Ic n="search" s={16} c="#7c3aed" sw={2.2} />
                    </div>
                    <div style={{ minWidth: 0, flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {r.from} → {r.to}
                      </div>
                      <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2, fontWeight: 500 }}>
                        {r.date}
                      </div>
                    </div>
                  </div>
                  <div style={{ color: "#7c3aed", fontWeight: 800, fontSize: 12, flexShrink: 0 }}>
                    Search →
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: "50px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <div style={{ width: 50, height: 50, borderRadius: "50%", background: C.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Ic n="search" s={20} c={C.muted} sw={2.2} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>No Recent Searches</div>
              <div style={{ fontSize: 12, color: C.muted, maxWidth: 360 }}>
                Your planned and searched routes across BMTC, Metro and Cabs will show up here.
              </div>
              <button
                onClick={onPlan}
                style={{
                  marginTop: 8,
                  background: "linear-gradient(135deg, #7c3aed, #9333ea)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 12,
                  padding: "9px 20px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                Plan a Journey
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          FRESH PAGE 2: SAVED PLACES
      ───────────────────────────────────────────────────────────── */}
      {activeView === "saved_places" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={handleBackToHome}
                style={{
                  background: C.dim,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 12,
                  padding: "8px 14px",
                  color: C.text,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                <span>←</span> Back to Home
              </button>
              <div>
                <h2 style={{ fontSize: isMobile ? 18 : 24, fontWeight: 900, color: C.text, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Ic n="star" s={20} c="#f59e0b" sw={2.2} /> Saved Places & Routes
                </h2>
                <p style={{ fontSize: 12, color: C.muted, margin: "2px 0 0 0" }}>
                  Bookmark your frequent routes, office commutes, and favorite destinations
                </p>
              </div>
            </div>
            <button
              onClick={onPlan}
              style={{
                background: "linear-gradient(135deg, #f59e0b, #d97706)",
                color: "#fff",
                border: "none",
                borderRadius: 12,
                padding: "8px 16px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit"
              }}
            >
              + Add New Place
            </button>
          </div>

          {data.saved && data.saved.length > 0 ? (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: 14 }}>
              {data.saved.map((r, i) => {
                const modeColor = MC[r.mode]?.color || C.accent;
                const modeBg = MC[r.mode]?.bg || "rgba(124, 58, 237, 0.05)";
                return (
                  <div
                    key={r.id || i}
                    onClick={() => onSelectRoute(r.from, r.to)}
                    style={{
                      background: C.card,
                      border: `1.5px solid ${C.border}`,
                      borderRadius: 16,
                      padding: "16px 18px",
                      cursor: "pointer",
                      transition: "all 0.2s ease",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 14
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.borderColor = modeColor + "66";
                      e.currentTarget.style.boxShadow = `0 8px 20px ${modeColor}15`;
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.borderColor = C.border;
                      e.currentTarget.style.boxShadow = "none";
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, minWidth: 0, flex: 1 }}>
                      <div style={{ width: 42, height: 42, borderRadius: 12, background: modeBg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                        <Ic n={MC[r.mode]?.icon || "mappin"} s={18} c={modeColor} sw={2} />
                      </div>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                          <span style={{ fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {r.custom_name ? r.custom_name : `${r.from} → ${r.to}`}
                          </span>
                          {r.custom_name && <Pill color={modeColor} small>{MC[r.mode]?.short || "SAVED"}</Pill>}
                        </div>
                        {r.custom_name && (
                          <div style={{ fontSize: 11.5, color: C.muted, marginTop: 1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                            {r.from} → {r.to}
                          </div>
                        )}
                        <div style={{ fontSize: 11, color: C.muted, marginTop: 2, fontWeight: 500 }}>
                          {r.date} · Est. Cost: ₹{r.cost}
                        </div>
                      </div>
                    </div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
                      <span style={{ fontSize: 12, color: modeColor, fontWeight: 700 }}>Plan →</span>
                      <button
                        onClick={(e) => { e.stopPropagation(); handleDeleteSavedRoute(r.id); }}
                        style={{
                          background: "none",
                          border: "none",
                          color: C.red,
                          cursor: "pointer",
                          padding: "6px",
                          borderRadius: 8
                        }}
                        title="Remove saved place"
                      >
                        <Ic n="x" s={14} c={C.red} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, padding: "50px 20px", textAlign: "center", display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
              <div style={{ width: 50, height: 50, borderRadius: "50%", background: C.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <Ic n="star" s={20} c="#f59e0b" sw={2.2} />
              </div>
              <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>No Saved Places Yet</div>
              <div style={{ fontSize: 12, color: C.muted, maxWidth: 360 }}>
                Bookmark your daily home-office routes or frequent transit stops for one-click access.
              </div>
              <button
                onClick={onPlan}
                style={{
                  marginTop: 8,
                  background: "linear-gradient(135deg, #f59e0b, #d97706)",
                  color: "#fff",
                  border: "none",
                  borderRadius: 12,
                  padding: "9px 20px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer"
                }}
              >
                + Add First Place
              </button>
            </div>
          )}
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          FRESH PAGE 3: MY GARAGE
      ───────────────────────────────────────────────────────────── */}
      {activeView === "my_garage" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={handleBackToHome}
                style={{
                  background: C.dim,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 12,
                  padding: "8px 14px",
                  color: C.text,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                <span>←</span> Back to Home
              </button>
              <div>
                <h2 style={{ fontSize: isMobile ? 18 : 24, fontWeight: 900, color: C.text, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Ic n="car" s={20} c="#10b981" sw={2.2} /> My Garage
                </h2>
                <p style={{ fontSize: 12, color: C.muted, margin: "2px 0 0 0" }}>
                  Add vehicles to calculate accurate personal driving costs and EV savings
                </p>
              </div>
            </div>
            <button
              onClick={() => setGarageOpen(!garageOpen)}
              style={{
                background: "linear-gradient(135deg, #10b981, #059669)",
                color: "#fff",
                border: "none",
                borderRadius: 12,
                padding: "8px 16px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit"
              }}
            >
              {garageOpen ? "Close Form" : "+ Add Vehicle"}
            </button>
          </div>

          {garageOpen && (
            <form onSubmit={handleAddVehicle} style={{ background: C.dim, borderRadius: 16, padding: 18, marginBottom: 20, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 12, textTransform: "uppercase" }}>New Vehicle Specs</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                {/* Vehicle Model with Autocomplete Dropdown */}
                <div style={{ position: "relative", width: "100%" }}>
                  <div style={{ display: "flex", alignItems: "center", position: "relative" }}>
                    <input 
                      value={vname} 
                      onChange={e => {
                        setVname(e.target.value);
                        setShowVehDropdown(true);
                        setVehHighlightIndex(-1);
                      }} 
                      onFocus={() => setShowVehDropdown(true)}
                      onKeyDown={handleVehInputKeyDown}
                      placeholder="Vehicle Model, e.g. Toyota Innova, Swift, Thar" 
                      required 
                      autoComplete="off"
                      style={{ 
                        width: "100%", 
                        background: C.surface, 
                        border: `1.5px solid ${showVehDropdown ? C.accent : C.border2}`, 
                        borderRadius: 10, 
                        color: C.text, 
                        padding: "10px 36px 10px 12px", 
                        fontSize: 13, 
                        outline: "none", 
                        fontFamily: "inherit",
                        transition: "border-color 0.2s"
                      }} 
                    />
                    <button
                      type="button"
                      tabIndex={-1}
                      onClick={() => setShowVehDropdown(!showVehDropdown)}
                      style={{
                        position: "absolute",
                        right: 8,
                        background: "none",
                        border: "none",
                        color: C.muted,
                        cursor: "pointer",
                        padding: "4px",
                        display: "flex",
                        alignItems: "center"
                      }}
                      title="Browse vehicle models"
                    >
                      <Ic n="chevron" s={14} c={C.muted} style={{ transform: showVehDropdown ? "rotate(180deg)" : "rotate(0deg)", transition: "transform 0.2s" }} />
                    </button>
                  </div>

                  {/* Dropdown Suggestions */}
                  {showVehDropdown && matchingVehicles.length > 0 && (
                    <>
                      <div 
                        onClick={() => setShowVehDropdown(false)} 
                        style={{ position: "fixed", inset: 0, zIndex: 999 }} 
                      />
                      <div 
                        style={{ 
                          position: "absolute", 
                          top: "calc(100% + 6px)", 
                          left: 0, 
                          right: 0, 
                          zIndex: 1000, 
                          background: C.surface, 
                          border: `1.5px solid ${C.border2}`, 
                          borderRadius: 14, 
                          boxShadow: "0 14px 34px rgba(0,0,0,0.45)", 
                          maxHeight: 240, 
                          overflowY: "auto",
                          padding: 6
                        }}
                      >
                        <div style={{ padding: "6px 10px", fontSize: 10, fontWeight: 800, color: C.muted, textTransform: "uppercase", letterSpacing: "0.5px", borderBottom: `1px solid ${C.border}`, marginBottom: 4, display: "flex", justifyContent: "space-between" }}>
                          <span>{vname.trim() ? `Matching Models (${matchingVehicles.length})` : "Popular Vehicles"}</span>
                          <span style={{ color: C.accent, fontWeight: 700 }}>Click to auto-fill</span>
                        </div>
                        {matchingVehicles.map((v, idx) => {
                          const isHighlighted = idx === vehHighlightIndex;
                          const fuelBadgeColor = v.fuel === "EV" ? "#10b981" : v.fuel === "Diesel" ? "#f59e0b" : v.fuel === "CNG" ? "#06b6d4" : "#8b5cf6";
                          const fuelBadgeBg = v.fuel === "EV" ? "rgba(16, 185, 129, 0.12)" : v.fuel === "Diesel" ? "rgba(245, 158, 11, 0.12)" : v.fuel === "CNG" ? "rgba(6, 182, 212, 0.12)" : "rgba(139, 92, 246, 0.12)";
                          const iconSymbol = v.type === "bike" ? "🏍️" : v.fuel === "EV" ? "⚡" : "🚗";

                          return (
                            <div
                              key={v.name + v.fuel + idx}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleSelectPresetVehicle(v);
                              }}
                              onMouseEnter={() => setVehHighlightIndex(idx)}
                              style={{
                                display: "flex",
                                alignItems: "center",
                                justifyContent: "space-between",
                                padding: "8px 10px",
                                borderRadius: 10,
                                cursor: "pointer",
                                background: isHighlighted ? C.dim : "transparent",
                                border: isHighlighted ? `1px solid ${C.border}` : "1px solid transparent",
                                transition: "all 0.15s ease",
                                gap: 10
                              }}
                            >
                              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0, flex: 1 }}>
                                <span style={{ fontSize: 14 }}>{iconSymbol}</span>
                                <span style={{ fontSize: 12.5, fontWeight: 600, color: C.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                                  {v.name}
                                </span>
                              </div>
                              <div style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}>
                                <span style={{
                                  fontSize: 10,
                                  fontWeight: 700,
                                  padding: "2px 7px",
                                  borderRadius: 6,
                                  color: fuelBadgeColor,
                                  background: fuelBadgeBg,
                                  border: `1px solid ${fuelBadgeColor}33`
                                }}>
                                  {v.fuel}
                                </span>
                                <span style={{ fontSize: 11, fontWeight: 600, color: C.muted }}>
                                  {v.eff} {v.fuel === "EV" ? "km/kWh" : "km/L"}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
                <div style={{ display: "flex", gap: 10 }}>
                  <select 
                    value={vfuel} 
                    onChange={e => setVfuel(e.target.value)} 
                    style={{ flex: 1, background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
                  >
                    <option value="Petrol">Petrol</option>
                    <option value="Diesel">Diesel</option>
                    <option value="EV">EV</option>
                    <option value="CNG">CNG</option>
                  </select>
                  <input 
                    type="number" 
                    step="0.01" 
                    value={veff} 
                    onChange={e => setVeff(e.target.value)} 
                    placeholder={vfuel === "EV" ? "km/kWh" : "km/L"} 
                    required 
                    style={{ flex: 1.2, background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }} 
                  />
                </div>
                <button 
                  type="submit" 
                  style={{ 
                    background: "linear-gradient(135deg, #10b981, #059669)", 
                    border: "none", 
                    color: "white", 
                    borderRadius: 12, 
                    padding: "11px", 
                    fontSize: 13, 
                    fontWeight: 700, 
                    cursor: "pointer", 
                    fontFamily: "inherit"
                  }}
                >
                  Save to Garage
                </button>
              </div>
            </form>
          )}

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: 14 }}>
            {vehicles.length > 0 ? (
              vehicles.map(v => (
                <div key={v.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 16 }}>
                  <div style={{ width: 40, height: 40, borderRadius: "50%", background: "rgba(16, 185, 129, 0.08)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                    <span style={{ fontSize: 16 }}>{v.fuel_type === "EV" ? "⚡" : "🚗"}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 14, fontWeight: 800, color: C.text, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{v.name}</div>
                    <div style={{ fontSize: 11.5, color: C.muted, marginTop: 2, fontWeight: 500 }}>
                      Type: {v.fuel_type} · Efficiency: {v.efficiency} {v.fuel_type === "EV" ? "km/kWh" : "km/L"}
                    </div>
                  </div>
                  <button 
                    onClick={() => handleDeleteVehicle(v.id)} 
                    style={{ 
                      background: "none", 
                      border: "none", 
                      color: C.red, 
                      cursor: "pointer", 
                      padding: "6px",
                      borderRadius: 8,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center"
                    }}
                    title="Remove vehicle"
                  >
                    <Ic n="x" s={14} c={C.red} />
                  </button>
                </div>
              ))
            ) : (
              <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "50px 20px", color: C.muted, background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12 }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", background: C.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Ic n="car" s={20} c={C.muted} sw={2.2} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>No Vehicles Added Yet</div>
                <div style={{ fontSize: 12, color: C.muted, maxWidth: 360 }}>
                  Add your car, bike or EV to get personalized fuel cost and driving comparisons.
                </div>
                <button
                  onClick={() => setGarageOpen(true)}
                  style={{
                    marginTop: 8,
                    background: "linear-gradient(135deg, #10b981, #059669)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 12,
                    padding: "9px 20px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  + Add First Vehicle
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          FRESH PAGE 4: DIGITAL GLOVEBOX
      ───────────────────────────────────────────────────────────── */}
      {activeView === "digital_glovebox" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={handleBackToHome}
                style={{
                  background: C.dim,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 12,
                  padding: "8px 14px",
                  color: C.text,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                <span>←</span> Back to Home
              </button>
              <div>
                <h2 style={{ fontSize: isMobile ? 18 : 24, fontWeight: 900, color: C.text, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Ic n="folder" s={20} c="#3b82f6" sw={2.2} /> Digital Glovebox
                </h2>
                <p style={{ fontSize: 12, color: C.muted, margin: "2px 0 0 0" }}>
                  Cloud-synced reserved vault for DL, RC, Insurance & PUC (accessible on Website & Mobile App)
                </p>
              </div>
            </div>
            <button
              onClick={() => setGloveboxOpen(!gloveboxOpen)}
              style={{
                background: "linear-gradient(135deg, #3b82f6, #2563eb)",
                color: "#fff",
                border: "none",
                borderRadius: 12,
                padding: "8px 16px",
                fontSize: 12.5,
                fontWeight: 700,
                cursor: "pointer",
                fontFamily: "inherit"
              }}
            >
              {gloveboxOpen ? "Close Form" : "+ Add Document"}
            </button>
          </div>

          {/* Reserved Cloud Storage Quota Banner */}
          <div style={{
            background: "linear-gradient(135deg, rgba(59, 130, 246, 0.12), rgba(124, 58, 237, 0.10))",
            border: "1.5px solid rgba(59, 130, 246, 0.35)",
            borderRadius: 16,
            padding: "13px 16px",
            marginBottom: 16,
            display: "flex",
            flexDirection: "column",
            gap: 8,
          }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 15 }}>☁️</span>
                <span style={{ fontSize: 12.5, fontWeight: 900, color: C.text }}>
                  {docQuota?.storage_provider || "Reserved Cloud Document Vault (Web & Mobile App Synced)"}
                </span>
              </div>
              <span style={{ fontSize: 11.5, fontWeight: 800, color: "#3b82f6" }}>
                {docQuota ? `${docQuota.used_mb} MB / ${docQuota.reserved_mb} MB Used (${docQuota.remaining_mb} MB Free)` : "10 MB Reserved Cloud Space"}
              </span>
            </div>
            <div style={{ width: "100%", height: 7, borderRadius: 999, background: C.surface, overflow: "hidden", border: `1px solid ${C.border}` }}>
              <div style={{
                width: `${Math.min(100, docQuota?.used_percent || 0)}%`,
                height: "100%",
                background: (docQuota?.used_percent || 0) > 85
                  ? "linear-gradient(90deg, #f59e0b, #ef4444)"
                  : "linear-gradient(90deg, #3b82f6, #10b981)",
                transition: "width 0.3s ease",
              }} />
            </div>
          </div>

          {gloveboxOpen && (
            <form onSubmit={handleAddDocument} style={{ background: C.dim, borderRadius: 16, padding: 18, marginBottom: 20, border: `1px solid ${C.border}` }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: C.muted, marginBottom: 12, textTransform: "uppercase" }}>New Document Upload</div>
              <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                <select 
                  value={docType} 
                  onChange={e => setDocType(e.target.value)} 
                  style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
                >
                  <option value="Driving License">Driving License</option>
                  <option value="Registration Certificate (RC)">Registration Certificate (RC)</option>
                  <option value="Insurance Policy">Insurance Policy</option>
                  <option value="Pollution Under Control (PUC)">Pollution Under Control (PUC)</option>
                </select>
                <div style={{ display: "flex", gap: 10 }}>
                  <input 
                    value={docNum} 
                    onChange={e => setDocNum(e.target.value)} 
                    placeholder="Doc No." 
                    required 
                    style={{ flex: 1, background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }} 
                  />
                  <input 
                    type="date" 
                    value={docExpiry} 
                    onChange={e => setDocExpiry(e.target.value)} 
                    required 
                    style={{ flex: 1, background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }} 
                  />
                </div>
                <div>
                  <input id="doc-file-input" type="file" onChange={e => setDocFile(e.target.files[0])} required style={{ fontSize: 11, color: C.text }} />
                </div>
                <button 
                  type="submit" 
                  style={{ 
                    background: "linear-gradient(135deg, #3b82f6, #2563eb)", 
                    border: "none", 
                    color: "white", 
                    borderRadius: 12, 
                    padding: "11px", 
                    fontSize: 13, 
                    fontWeight: 700, 
                    cursor: "pointer", 
                    fontFamily: "inherit"
                  }}
                >
                  Upload & Secure
                </button>
              </div>
            </form>
          )}

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "repeat(2, 1fr)", gap: 14 }}>
            {documents.length > 0 ? (
              documents.map(d => {
                const status = getDocExpiryStatus(d.expiry_date);
                return (
                  <div key={d.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", background: C.card, border: `1.5px solid ${C.border}`, borderRadius: 16 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <span style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{d.doc_type}</span>
                        <Pill color={status.color} small>{status.label}</Pill>
                      </div>
                      <div style={{ fontSize: 11, color: C.muted, marginTop: 4, fontWeight: 500, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        No: {d.doc_number}
                        {d.file_size_bytes > 0 ? ` · ${Math.max(1, Math.round(d.file_size_bytes / 1024))} KB` : ""}
                        {" · "}☁️ Cloud Synced
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                      <button 
                        type="button"
                        onClick={() => setPreviewDoc(d)}
                        style={{ 
                          background: "rgba(59, 130, 246, 0.08)", 
                          color: "#3b82f6", 
                          border: `1px solid rgba(59, 130, 246, 0.25)`, 
                          borderRadius: 8, 
                          padding: "5px 12px", 
                          fontSize: 11.5, 
                          fontWeight: 700, 
                          cursor: "pointer",
                          fontFamily: "inherit"
                        }}
                      >
                        View
                      </button>
                      <button 
                        onClick={() => handleDeleteDocument(d.id)} 
                        style={{ 
                          background: "none", 
                          border: "none", 
                          color: C.red, 
                          cursor: "pointer", 
                          padding: "6px",
                          borderRadius: 8,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center"
                        }}
                        title="Delete document"
                      >
                        <Ic n="x" s={14} c={C.red} />
                      </button>
                    </div>
                  </div>
                );
              })
            ) : (
              <div style={{ gridColumn: "1 / -1", textAlign: "center", padding: "50px 20px", color: C.muted, background: C.card, border: `1px solid ${C.border}`, borderRadius: 20, display: "flex", alignItems: "center", justifyContent: "center", flexDirection: "column", gap: 12 }}>
                <div style={{ width: 50, height: 50, borderRadius: "50%", background: C.dim, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Ic n="folder" s={20} c={C.muted} sw={2.2} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: C.text }}>No Documents Uploaded Yet</div>
                <div style={{ fontSize: 12, color: C.muted, maxWidth: 360 }}>
                  Upload Driving License, RC, Insurance & PUC to store them securely and get timely renewal alerts.
                </div>
                <button
                  onClick={() => setGloveboxOpen(true)}
                  style={{
                    marginTop: 8,
                    background: "linear-gradient(135deg, #3b82f6, #2563eb)",
                    color: "#fff",
                    border: "none",
                    borderRadius: 12,
                    padding: "9px 20px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer"
                  }}
                >
                  + Upload Document
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ─────────────────────────────────────────────────────────────
          FRESH PAGE 5: QUICK ACTIONS & LIVE TOOLS
      ───────────────────────────────────────────────────────────── */}
      {activeView === "quick_actions" && (
        <div>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <button
                onClick={handleBackToHome}
                style={{
                  background: C.dim,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 12,
                  padding: "8px 14px",
                  color: C.text,
                  fontSize: 12.5,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                <span>←</span> Back to Home
              </button>
              <div>
                <h2 style={{ fontSize: isMobile ? 18 : 24, fontWeight: 900, color: C.text, margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
                  <Ic n="now" s={20} c="#ec4899" sw={2.2} /> Quick Actions & Transit Tools
                </h2>
                <p style={{ fontSize: 12, color: C.muted, margin: "2px 0 0 0" }}>
                  Live map, fare charts, weather, traffic alerts and route lookup
                </p>
              </div>
            </div>
          </div>

          {/* Tools Grid */}
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(3, 1fr)", gap: 14 }}>
            {[
              { id: "live_map", label: "Live Map", sub: "Track live transit", icon: "gps", color: "#10b981", bg: "rgba(16, 185, 129, 0.08)" },
              { id: "fare_guide", label: "Fare Guide", sub: "BMTC & Metro fares", icon: "table", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.08)" },
              { id: "alerts", label: "Alerts & Weather", sub: "Rain & road updates", icon: "bell", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.08)" },
              { id: "search_saved_routes", label: "Search Saved Routes", sub: "Filter saved trips", icon: "search", color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.08)" },
              { id: "search_place", label: "Search a Place", sub: "Bus stops & stations", icon: "gps", color: "#ec4899", bg: "rgba(236, 72, 153, 0.08)" },
              { id: "route_lookup_journey", label: "Route Lookup", sub: "Point-to-point journey", icon: "route", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.08)" },
            ].map(act => (
              <div 
                key={act.label}
                onClick={() => {
                  if (act.id === "live_map") {
                    setShowLiveMapModal(true);
                  } else if (act.id === "fare_guide") {
                    setShowFareGuideModal(true);
                  } else if (act.id === "alerts") {
                    setShowWeatherModal(true);
                  } else if (act.id === "search_saved_routes") {
                    setShowSearchSavedRoutesModal(true);
                  } else if (act.id === "search_place") {
                    setShowStopsInfo(true);
                  } else if (act.id === "route_lookup_journey") {
                    setShowRouteLookupJourneyModal(true);
                  }
                }}
                style={{ 
                  border: `1.5px solid ${C.border}`,
                  borderRadius: 16, 
                  padding: "16px", 
                  display: "flex", 
                  flexDirection: "column", 
                  gap: 10,
                  background: C.card,
                  cursor: "pointer",
                  transition: "all 0.2s ease"
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = "translateY(-3px)";
                  e.currentTarget.style.borderColor = act.color + "55";
                  e.currentTarget.style.boxShadow = `0 8px 20px ${act.color}15`;
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = "none";
                  e.currentTarget.style.borderColor = C.border;
                  e.currentTarget.style.boxShadow = "none";
                }}
              >
                <div style={{ width: 36, height: 36, borderRadius: "50%", background: act.bg, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  <Ic n={act.icon} s={16} c={act.color} sw={2.2} />
                </div>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: C.text }}>{act.label}</div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 2, fontWeight: 500 }}>{act.sub}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

        {/* Bicycle Register Modal Popup */}
        {showBicyclePopup && (
          <div style={{
            position: "fixed",
            top: 0, left: 0, right: 0, bottom: 0,
            background: "rgba(30, 27, 36, 0.4)",
            backdropFilter: "blur(4px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 9999,
            animation: "fadeIn 0.25s ease-out"
          }}>
            <div style={{
              background: "#ffffff",
              borderRadius: 24,
              padding: 28,
              maxWidth: 400,
              width: "90%",
              boxShadow: "rgba(124, 58, 237, 0.16) 0 20px 50px",
              border: "1px solid #f1f1f5",
              textAlign: "center"
            }}>
              <div style={{ fontSize: 44, marginBottom: 16 }}>🚲</div>
              <h3 style={{ fontSize: 18, fontWeight: 900, color: "#1e1b24", margin: "0 0 8px 0" }}>Have a bicycle?</h3>
              <p style={{ fontSize: 13, color: C.muted, margin: "0 0 24px 0", lineHeight: "1.5" }}>
                Would you like to add it to your garage? It will allow you to see cycling options and routes for short journeys.
              </p>
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={async () => {
                    setShowBicyclePopup(false);
                    try {
                      await apiAddVehicle(token, {
                        name: "Bicycle",
                        fuel_type: "EV",
                        efficiency: 999.0
                      });
                      const vehs = await apiGetVehicles(token);
                      setVehicles(vehs);
                      if (onRefreshVehicles) onRefreshVehicles();
                    } catch (err) {
                      alert(err.message);
                    }
                  }}
                  style={{
                    flex: 1,
                    background: "linear-gradient(135deg, #7c3aed, #a855f7)",
                    color: "white",
                    border: "none",
                    borderRadius: 14,
                    padding: "12px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  Yes
                </button>
                <button
                  onClick={() => setShowBicyclePopup(false)}
                  style={{
                    flex: 1,
                    background: "#ffffff",
                    color: C.muted,
                    border: `1.5px solid ${C.border2}`,
                    borderRadius: 14,
                    padding: "12px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  No
                </button>
              </div>
            </div>
          </div>
        )}

      {showLiveMapModal && (
        <LiveMapModal
          initialMapStyle={mapStyle}
          useOsm={useOsm}
          setUseOsm={setUseOsm}
          stops={stops}
          onSelectRoute={onSelectRoute}
          onClose={() => setShowLiveMapModal(false)}
        />
      )}

      {showFareGuideModal && (
        <FareGuideModal
          onClose={() => setShowFareGuideModal(false)}
        />
      )}

      {showSearchSavedRoutesModal && (
        <SearchSavedRoutesModal
          savedRoutes={data.saved || []}
          onSelect={(s, d) => onSelectRoute(s, d)}
          onClose={() => setShowSearchSavedRoutesModal(false)}
          stops={stops}
        />
      )}

      {showRouteLookupJourneyModal && (
        <RouteLookupJourneyModal
          stops={stops}
          onSearch={(s, d) => onSelectRoute(s, d)}
          onClose={() => setShowRouteLookupJourneyModal(false)}
        />
      )}

      {/* In-App Document Previewer Modal */}
      {previewDoc && (
        <div
          onClick={() => setPreviewDoc(null)}
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(8, 9, 15, 0.8)",
            backdropFilter: "blur(8px)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            padding: isMobile ? 12 : 24,
            zIndex: 10000
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: C.surface,
              border: `1px solid ${C.border}`,
              borderRadius: 24,
              width: "100%",
              maxWidth: 820,
              maxHeight: "92vh",
              display: "flex",
              flexDirection: "column",
              overflow: "hidden",
              boxShadow: "0 25px 50px rgba(0,0,0,0.6)"
            }}
          >
            {/* Modal Header */}
            <div style={{ padding: "16px 20px", borderBottom: `1px solid ${C.border}`, display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                <span style={{ fontSize: 24 }}>📄</span>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>{previewDoc.doc_type}</div>
                  <div style={{ fontSize: 12, color: C.muted }}>Number: {previewDoc.doc_number || "N/A"} · Expiry: {previewDoc.expiry_date || "N/A"}</div>
                </div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <a
                  href={`${API_BASE}/api/user/documents/${previewDoc.id}/file?token=${encodeURIComponent(token)}`}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    background: "rgba(124, 58, 237, 0.12)",
                    border: "1px solid rgba(124, 58, 237, 0.3)",
                    color: C.accent,
                    borderRadius: 10,
                    padding: "7px 14px",
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 6
                  }}
                >
                  ↗ Open Full Screen
                </a>
                <button
                  onClick={() => setPreviewDoc(null)}
                  style={{
                    background: C.dim,
                    border: `1px solid ${C.border2}`,
                    color: C.muted,
                    fontSize: 16,
                    width: 32,
                    height: 32,
                    borderRadius: "50%",
                    cursor: "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center"
                  }}
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Document Content Frame */}
            <div style={{ flex: 1, padding: 16, overflowY: "auto", display: "flex", alignItems: "center", justifyContent: "center", background: "#0b0d14", minHeight: 420 }}>
              {previewDoc.file_path && previewDoc.file_path.toLowerCase().endsWith(".pdf") ? (
                <iframe
                  src={`${API_BASE}/api/user/documents/${previewDoc.id}/file?token=${encodeURIComponent(token)}`}
                  title="PDF Viewer"
                  style={{ width: "100%", height: "68vh", border: "none", borderRadius: 12, background: "#ffffff" }}
                />
              ) : (
                <img
                  src={`${API_BASE}/api/user/documents/${previewDoc.id}/file?token=${encodeURIComponent(token)}`}
                  alt={previewDoc.doc_type}
                  style={{ maxWidth: "100%", maxHeight: "68vh", objectFit: "contain", borderRadius: 12 }}
                  onError={(e) => {
                    e.currentTarget.style.display = "none";
                  }}
                />
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

function AuthScreen({ onLoginSuccess, onBackToHome, initialMode = "login", isMobile = false }) {
  const [isLogin, setIsLogin] = useState(initialMode !== "signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(false);
  const [userFocused, setUserFocused] = useState(false);
  const [passFocused, setPassFocused] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!username.trim() || !password) return;
    setLoading(true); setError(null);
    try {
      if (isLogin) {
        const res = await apiLogin(username.trim(), password);
        onLoginSuccess(res.username, res.access_token);
      } else {
        const res = await apiSignup(username.trim(), password);
        onLoginSuccess(res.username, res.access_token);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: `linear-gradient(135deg, ${C.bg} 0%, #eef0f6 100%)`,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      justifyContent: "center",
      padding: isMobile ? "20px 14px" : 20,
      boxSizing: "border-box",
      fontFamily: "'Plus Jakarta Sans', 'Outfit', 'Segoe UI', sans-serif"
    }}>
      {onBackToHome && (
        <button
          onClick={onBackToHome}
          style={{
            background: "none",
            border: "none",
            color: C.accent,
            fontWeight: 800,
            cursor: "pointer",
            fontSize: 14,
            display: "flex",
            alignItems: "center",
            gap: 6,
            marginBottom: 20,
            transition: "all 0.2s ease",
            padding: "8px 16px",
            borderRadius: 10
          }}
          onMouseEnter={e => e.currentTarget.style.transform = "translateX(-4px)"}
          onMouseLeave={e => e.currentTarget.style.transform = "none"}
        >
          <Ic n="arrow" s={14} c={C.accent} sw={2.5} style={{ transform: "rotate(180deg)" }} />
          Back to Home
        </button>
      )}
      <div style={{
        background: C.surface,
        border: `1px solid ${C.border2}`,
        borderRadius: isMobile ? 20 : 24,
        width: "100%",
        maxWidth: 400,
        boxSizing: "border-box",
        padding: isMobile ? "24px 20px" : 36,
        boxShadow: "0 20px 50px rgba(26, 22, 37, 0.05), 0 1px 3px rgba(0, 0, 0, 0.02)",
        position: "relative"
      }}>

        {/* Header */}
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", marginBottom: 28 }}>
          <div style={{
            width: 48,
            height: 48,
            borderRadius: 14,
            background: "linear-gradient(135deg, #7c3aed, #ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            marginBottom: 14,
            boxShadow: "rgba(124, 58, 237, 0.2) 0 8px 16px"
          }}>
            <Ic n="bus" s={24} c="white" sw={2.2} />
          </div>
          <div style={{ fontWeight: 900, fontSize: 22, color: C.text, letterSpacing: "-0.04em" }}>BengaluruGo</div>
          <div style={{ fontSize: 10, color: C.muted, letterSpacing: "0.15em", marginTop: 4, fontWeight: 700 }}>SMART UNIFIED TRANSIT GUIDE</div>
        </div>

        {/* Title */}
        <div style={{ fontSize: 16, fontWeight: 800, color: C.text, marginBottom: 18, textAlign: "center" }}>
          {isLogin ? "Sign In to your Account" : "Create your Account"}
        </div>

        <form onSubmit={handleSubmit} style={{ display: "flex", flexDirection: "column", gap: 14, width: "100%", boxSizing: "border-box" }}>
          <div style={{ width: "100%", boxSizing: "border-box" }}>
            <input
              type="text"
              placeholder="Username"
              value={username}
              onChange={e => setUsername(e.target.value)}
              onFocus={() => setUserFocused(true)}
              onBlur={() => setUserFocused(false)}
              required
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: C.surface,
                border: `1.5px solid ${userFocused ? C.accent : C.border2}`,
                borderRadius: 12,
                color: C.text,
                padding: "12px 14px",
                fontSize: 14,
                outline: "none",
                fontFamily: "inherit",
                transition: "all 0.15s ease",
                boxShadow: userFocused ? `0 0 0 3px ${C.accent}20` : "none"
              }}
            />
          </div>
          <div style={{ width: "100%", boxSizing: "border-box" }}>
            <input
              type="password"
              placeholder="Password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              onFocus={() => setPassFocused(true)}
              onBlur={() => setPassFocused(false)}
              required
              style={{
                width: "100%",
                boxSizing: "border-box",
                background: C.surface,
                border: `1.5px solid ${passFocused ? C.accent : C.border2}`,
                borderRadius: 12,
                color: C.text,
                padding: "12px 14px",
                fontSize: 14,
                outline: "none",
                fontFamily: "inherit",
                transition: "all 0.15s ease",
                boxShadow: passFocused ? `0 0 0 3px ${C.accent}20` : "none"
              }}
            />
          </div>

          {error && (
            <div style={{
              background: `${C.red}15`,
              border: `1px solid ${C.red}30`,
              borderRadius: 10,
              padding: "10px 12px",
              fontSize: 12,
              color: C.red,
              display: "flex",
              alignItems: "center",
              gap: 6
            }}>
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            style={{
              width: "100%",
              boxSizing: "border-box",
              background: `linear-gradient(135deg, ${C.accent}, #a855f7)`,
              border: "none",
              color: "white",
              borderRadius: 12,
              padding: "13px",
              fontSize: 14,
              fontWeight: 800,
              cursor: loading ? "wait" : "pointer",
              boxShadow: `0 4px 20px ${C.accent}30`,
              marginTop: 6,
              transition: "all 0.15s ease"
            }}
            onMouseEnter={e => {
              e.currentTarget.style.opacity = "0.95";
              e.currentTarget.style.transform = "translateY(-1px)";
            }}
            onMouseLeave={e => {
              e.currentTarget.style.opacity = "1";
              e.currentTarget.style.transform = "none";
            }}
          >
            {loading ? (
              <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                <div style={{ width: 14, height: 14, borderRadius: "50%", border: "2px solid white", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />
                <span>Processing...</span>
              </div>
            ) : (
              isLogin ? "Sign In" : "Sign Up"
            )}
          </button>
        </form>

        {/* Switcher */}
        <div style={{ marginTop: 24, fontSize: 13, textAlign: "center", color: C.muted }}>
          {isLogin ? "New to UTRS? " : "Already have an account? "}
          <button
            onClick={() => { setIsLogin(!isLogin); setError(null); }}
            style={{
              background: "none",
              border: "none",
              color: C.accent,
              fontWeight: 700,
              cursor: "pointer",
              padding: "0 4px",
              fontSize: 13,
              textDecoration: "underline"
            }}
          >
            {isLogin ? "Create Account" : "Sign In"}
          </button>
        </div>
      </div>
    </div>
  );
}


// Sub-components for chatbot multimodal routing comparisons & nearby POIs
function ComparisonDashboard({ data, onSelectRoute }) {
  const [expandedMode, setExpandedMode] = useState(null);
  
  if (!data || !data.options) return null;

  const modeIcons = {
    bmtc: "🚌",
    metro: "🚇",
    multimodal: "🔀",
    ola: "🚕",
    uber: "🚙",
    rapido: "🏍️",
    namma_yatri: "🛺",
    car: "🚗",
    bike: "🛵"
  };

  const modeLabels = {
    bmtc: "BMTC Bus",
    metro: "Namma Metro",
    multimodal: "Bus + Metro",
    ola: "Ola Cab",
    uber: "Uber Cab",
    rapido: "Rapido Ride",
    namma_yatri: "Namma Yatri",
    car: "Personal Car",
    bike: "Personal Bike"
  };

  const modeColors = {
    bmtc: "#3b82f6",
    metro: "#10b981",
    multimodal: "#ec4899",
    ola: "#f5c518",
    uber: "#e0e0e0",
    rapido: "#a855f7",
    namma_yatri: "#f97316",
    car: "#22c55e",
    bike: "#14b8a6"
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10, marginTop: 8, width: "100%" }}>
      {data.options.map((opt) => {
        const isExpanded = expandedMode === opt.mode;
        const color = modeColors[opt.mode] || "#64748b";
        
        return (
          <div
            key={opt.mode}
            style={{
              background: "#121420",
              border: `1.5px solid ${isExpanded ? color : "#272a3d"}`,
              borderRadius: 12,
              padding: 12,
              transition: "all 0.2s ease",
              boxShadow: "0 4px 12px rgba(0, 0, 0, 0.15)"
            }}
          >
            {/* Header row */}
            <div 
              style={{ display: "flex", justifyContent: "space-between", alignItems: "center", cursor: "pointer" }}
              onClick={() => setExpandedMode(isExpanded ? null : opt.mode)}
            >
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <span style={{ fontSize: 18 }}>{modeIcons[opt.mode] || "🚗"}</span>
                <span style={{ fontSize: 13, fontWeight: 800, color: "#ffffff" }}>
                  {modeLabels[opt.mode] || opt.mode}
                </span>
                {opt.score && (
                  <span style={{
                    fontSize: 9.5,
                    fontWeight: 800,
                    color: color,
                    background: `${color}15`,
                    padding: "2px 6px",
                    borderRadius: 6
                  }}>
                    {Math.round(opt.score)}% Match
                  </span>
                )}
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span style={{ fontSize: 13, fontWeight: 900, color: "#ffffff" }}>₹{opt.cost}</span>
                <span style={{ fontSize: 11, color: "#64748b" }}>{isExpanded ? "▲" : "▼"}</span>
              </div>
            </div>

            {/* Quick Stats Grid */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr 1fr",
              gap: 8,
              marginTop: 10,
              padding: "6px 8px",
              background: "#08090f",
              borderRadius: 8,
              fontSize: 10.5,
              color: "#94a3b8"
            }}>
              <div>🕒 <strong>{opt.time} min</strong></div>
              <div>📏 <strong>{opt.details?.distance || opt.walking_distance || 0} km</strong></div>
              {(opt.mode === "car" || opt.mode === "bike") ? (
                <div>⛽ <strong>{opt.details?.fuel_needed || opt.fuel_needed || 0} L</strong></div>
              ) : (
                <div>🚶 <strong>{opt.walking_distance || 0} km</strong></div>
              )}
              <div style={{ gridColumn: "span 3", display: "flex", justifyContent: "space-between" }}>
                <span>🌿 CO₂: <strong>{((opt.co2_kg || 0) * 1000).toFixed(0)}g CO₂</strong></span>
                {(opt.mode === "car" || opt.mode === "bike") && (
                  <span style={{ fontSize: 8.5, color: "#f5c518", fontWeight: 700 }}>* Estimated</span>
                )}
              </div>
            </div>

            {/* Explanation and Buttons */}
            {isExpanded && (
              <div style={{ marginTop: 10, borderTop: "1px solid #272a3d", paddingTop: 10 }}>
                <p style={{ fontSize: 11, color: "#94a3b8", lineHeight: 1.4, margin: "0 0 10px 0" }}>
                  {opt.explanation}
                </p>

                {/* Multi-stop leg breakdown */}
                {opt.legs && opt.legs.length > 1 && (
                  <div style={{ marginBottom: 12, padding: 8, background: "#08090f", borderRadius: 8 }}>
                    <div style={{ fontSize: 9.5, fontWeight: 800, color: "#64748b", textTransform: "uppercase", marginBottom: 6 }}>Itinerary Breakdown</div>
                    {opt.legs.map((leg, lIdx) => (
                      <div key={lIdx} style={{ display: "flex", justifyContent: "space-between", fontSize: 10.5, color: "#94a3b8", marginBottom: 4 }}>
                        <span>📍 Leg {lIdx+1}: {leg.from_stop || leg.source || `Stop ${lIdx+1}`} → {leg.to_stop || leg.destination || `Stop ${lIdx+2}`}</span>
                        <span style={{ fontWeight: 700, color: "#ffffff" }}>₹{leg.cost} · {leg.time}m</span>
                      </div>
                    ))}
                  </div>
                )}

                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      onSelectRoute(opt.mode);
                    }}
                    style={{
                      flex: 1,
                      padding: "8px 12px",
                      background: `linear-gradient(135deg, ${color}, ${color}dd)`,
                      border: "none",
                      borderRadius: 8,
                      color: "#ffffff",
                      fontSize: 11,
                      fontWeight: 700,
                      cursor: "pointer",
                      fontFamily: "inherit"
                    }}
                  >
                    Select & Draw Route 🗺️
                  </button>
                </div>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function NearbyPlacesDashboard({ data, onSelectPlace }) {
  if (!data || !data.places) return null;

  const places = data.places;

  const handleViewOnMap = (p) => {
    if (window.google && window.gMapInstance) {
      const pos = new window.google.maps.LatLng(p.lat, p.lng);
      window.gMapInstance.setCenter(pos);
      window.gMapInstance.setZoom(16);
      
      if (window.tempMarker) {
        window.tempMarker.setMap(null);
      }
      window.tempMarker = new window.google.maps.Marker({
        position: pos,
        map: window.gMapInstance,
        title: p.name,
        animation: window.google.maps.Animation.DROP
      });
      
      const infoWindow = new window.google.maps.InfoWindow({
        content: `<div style="color: black; font-weight: bold; padding: 4px;">${p.name}</div>`
      });
      infoWindow.open(window.gMapInstance, window.tempMarker);
    } else if (window.osmMapInstance) {
      const map = window.osmMapInstance;
      map.setView([p.lat, p.lng], 16);
      if (window.tempMarker) {
        map.removeLayer(window.tempMarker);
      }
      if (window.L) {
        window.tempMarker = window.L.marker([p.lat, p.lng]).addTo(map)
          .bindPopup(`<div style="color: black; font-weight: bold;">${p.name}</div>`)
          .openPopup();
      }
    }
  };

  const handleGetDirections = (p) => {
    if (onSelectPlace) {
      onSelectPlace(p);
    }
  };

  const categoryEmojis = {
    restaurant: "🍔",
    cafe: "☕",
    hotel: "🏨",
    hospital: "🏥",
    mall: "🛍️",
    atm: "🏧",
    petrol_pump: "⛽",
    bus_stop: "🚌",
    metro_station: "🚇",
    attraction: "🏛️"
  };

  const categoryLabels = {
    restaurant: "Restaurant",
    cafe: "Cafe",
    hotel: "Hotel",
    hospital: "Hospital",
    mall: "Shopping Mall",
    atm: "ATM",
    petrol_pump: "Petrol Pump",
    bus_stop: "Bus Stop",
    metro_station: "Metro Station",
    attraction: "Tourist Attraction"
  };

  return (
    <div style={{
      background: "#121420",
      border: "1.5px solid #3b82f644",
      borderRadius: 12,
      padding: 12,
      marginTop: 8,
      width: "100%"
    }}>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
        <div style={{ fontSize: 11, fontWeight: 800, color: "#3b82f6", textTransform: "uppercase" }}>
          📍 Explore Near {data.location || "Destination"}
        </div>
        {!data.is_live && (
          <span style={{ fontSize: 8.5, color: "#f5c518", fontWeight: 700, background: "#f5c51815", padding: "2px 6px", borderRadius: 4 }}>
            Estimated Fallback
          </span>
        )}
      </div>

      <div style={{ display: "flex", flexDirection: "column", gap: 8, maxHeight: 220, overflowY: "auto", paddingRight: 4 }}>
        {places.length === 0 ? (
          <div style={{ fontSize: 11, color: "#64748b", textAlign: "center", padding: "10px 0" }}>
            No nearby options found.
          </div>
        ) : (
          places.map((p, idx) => (
            <div key={idx} style={{
              background: "#08090f",
              borderRadius: 10,
              padding: 10,
              fontSize: 11,
              border: "1px solid #1e2440",
              display: "flex",
              flexDirection: "column",
              gap: 6
            }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                <div>
                  <div style={{ fontWeight: 800, color: "#ffffff", fontSize: 12 }}>{p.name}</div>
                  <div style={{ fontSize: 9.5, color: "#64748b", marginTop: 2 }}>
                    {categoryEmojis[p.category] || "📍"} {categoryLabels[p.category] || p.category}
                  </div>
                </div>
                <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 2 }}>
                  <span style={{ fontWeight: 700, color: "#3b82f6", fontSize: 11 }}>
                     {p.distance_km || p.distance} km
                  </span>
                  {p.rating && (
                    <span style={{ color: "#f5c518", fontWeight: 700, fontSize: 9.5 }}>
                      ⭐ {p.rating}
                    </span>
                  )}
                  {p.open_now !== undefined && p.open_now !== null && (
                    <span style={{ fontSize: 8.5, color: p.open_now ? "#10b981" : "#ef4444", fontWeight: 800 }}>
                      {p.open_now ? "🟢 OPEN NOW" : "🔴 CLOSED"}
                    </span>
                  )}
                </div>
              </div>

              {p.address && (
                <div style={{ fontSize: 10, color: "#94a3b8", display: "flex", gap: 4, alignItems: "center" }}>
                  <span>📍</span>
                  <span style={{ textOverflow: "ellipsis", overflow: "hidden", whiteSpace: "nowrap", maxWidth: 220 }}>
                    {p.address}
                  </span>
                </div>
              )}

              <div style={{ display: "flex", gap: 6, marginTop: 4 }}>
                <button
                  onClick={() => handleViewOnMap(p)}
                  style={{
                    flex: 1,
                    padding: "5px 10px",
                    background: "#1e293b",
                    border: "1px solid #334155",
                    borderRadius: 6,
                    color: "#ffffff",
                    fontSize: 9.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  View on Map 🗺️
                </button>
                <button
                  onClick={() => handleGetDirections(p)}
                  style={{
                    flex: 1,
                    padding: "5px 10px",
                    background: "linear-gradient(135deg, #3b82f6, #1d4ed8)",
                    border: "none",
                    borderRadius: 6,
                    color: "#ffffff",
                    fontSize: 9.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  Get Directions ➡️
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

function formatSpeechText(rawText) {
  if (!rawText) return "";
  return String(rawText)
    .replace(/\*\*(.*?)\*\*/g, "$1")
    .replace(/\*(.*?)\*/g, "$1")
    .replace(/₹\s*/g, "rupees ")
    .replace(/→|➔/g, " to ")
    .replace(/CO₂/g, "C O 2")
    .replace(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
}

function ChatbotWidget({ triggerSearch, setSelected, setSrc, setDst, src, token, onNavigateFeature, setPassengers, isMobile = false }) {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [voiceReplyEnabled, setVoiceReplyEnabled] = useState(false);
  const [listening, setListening] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(null);
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = useRef(null);
  const speechSupported = typeof window !== "undefined" && Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
  const ttsSupported = typeof window !== "undefined" && "speechSynthesis" in window;
  const [sessionId, setSessionId] = useState(() => localStorage.getItem("bmtc_chatbot_session") || "session_" + Date.now());
  const initialGreeting = {
    sender: "bot",
    text: "Hello! I am your BengaluruGo AI Copilot powered by RIAR (Retrieve → Interpret/Clarify → Act → Respond). Type or tap the mic to speak for multi-modal routes, live BMTC buses, Namma Metro, Ola/Uber/Rapido/Namma Yatri comparisons, Ride Calendar, or Glovebox.",
    suggested_followups: ["Track bus 500-D live", "Pink Line Metro status", "Show my Ride Calendar", "Cheapest route to Majestic"]
  };
  const [messages, setMessages] = useState([initialGreeting]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef(null);

  const stopSpeaking = useCallback(() => {
    try {
      if (ttsSupported) window.speechSynthesis.cancel();
    } catch { }
    setSpeakingIdx(null);
  }, [ttsSupported]);

  const speakBotReply = useCallback((rawText, idx = null) => {
    if (!ttsSupported || !rawText) return;
    const clean = formatSpeechText(rawText);
    if (!clean) return;
    try {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(clean);
      const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
      const preferredVoice =
        voices.find((v) => v.lang && v.lang.toLowerCase().includes("en-in")) ||
        voices.find((v) => v.lang && v.lang.toLowerCase().startsWith("en"));
      if (preferredVoice) utter.voice = preferredVoice;
      utter.lang = "en-IN";
      utter.rate = 1.03;
      utter.pitch = 1.0;
      utter.onstart = () => setSpeakingIdx(idx);
      utter.onend = () => setSpeakingIdx(null);
      utter.onerror = () => setSpeakingIdx(null);
      setSpeakingIdx(idx);
      window.speechSynthesis.speak(utter);
    } catch {
      setSpeakingIdx(null);
    }
  }, [ttsSupported]);

  const stopListening = useCallback(() => {
    try {
      recognitionRef.current?.stop();
    } catch { }
    setListening(false);
  }, []);

  const resetChat = () => {
    stopSpeaking();
    stopListening();
    setSessionId("session_" + Date.now());
    setMessages([initialGreeting]);
    setInput("");
    setVoiceError("");
  };

  useEffect(() => {
    localStorage.setItem("bmtc_chatbot_session", sessionId);
  }, [sessionId]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages, loading, open]);

  useEffect(() => {
    return () => {
      stopSpeaking();
      stopListening();
    };
  }, [stopSpeaking, stopListening]);

  const sendMessage = async (text, opts = {}) => {
    if (!text.trim()) return;
    const shouldSpeak = Boolean(opts.forceSpeak || voiceReplyEnabled);
    stopSpeaking();
    setVoiceError("");

    // Add user message
    const userMsg = { sender: "user", text };
    setMessages(prev => [...prev, userMsg]);
    setInput("");
    setLoading(true);

    let latitude = null;
    let longitude = null;
    
    const lowerText = text.toLowerCase();
    const needsLocation = (
      lowerText.includes("near me") ||
      lowerText.includes("nearest") ||
      lowerText.includes("closest") ||
      lowerText.includes("restaurants near") ||
      lowerText.includes("cafe near") ||
      lowerText.includes("hospital near") ||
      lowerText.includes("places near") ||
      lowerText.includes("buses near me") ||
      lowerText.includes("my location")
    );

    if (needsLocation && navigator.geolocation) {
      try {
        const position = await new Promise((resolve, reject) => {
          navigator.geolocation.getCurrentPosition(resolve, reject, {
            timeout: 5000,
            maximumAge: 60000
          });
        });
        latitude = position.coords.latitude;
        longitude = position.coords.longitude;
      } catch (err) {
        console.warn("Geolocation query error:", err);
      }
    }

    try {
      const headers = { "Content-Type": "application/json" };
      const authTok = token || localStorage.getItem("token");
      if (authTok && authTok !== "demo_token") {
        headers["Authorization"] = `Bearer ${authTok}`;
      }
      const response = await fetch(`${API_BASE}/api/chatbot/query`, {
        method: "POST",
        headers,
        body: JSON.stringify({
          session_id: sessionId,
          message: text,
          history: messages.map(m => ({ sender: m.sender, text: m.text })),
          latitude,
          longitude,
          user_id: 1
        }),
      });

      if (!response.ok) throw new Error("Server error");
      const data = await response.json();

      if (data.session_id) {
        setSessionId(data.session_id);
      }

      const botReplyText = data.text || data.answer || data.response || "";
      setMessages(prev => {
        const nextIdx = prev.length;
        const nextArr = [...prev, {
          sender: "bot",
          text: botReplyText,
          intent: data.intent,
          parameters: data.parameters,
          embedded_data: data.embedded_data,
          suggested_followups: data.suggested_followups || [],
          clarification_options: data.clarification_options || [],
          needs_clarification: Boolean(data.needs_clarification),
          feature_action: data.feature_action || null,
          riar_trace: data.riar_trace || null,
          rag_grounded: data.rag_grounded,
          sources: data.grounded_sources || []
        }];
        if (shouldSpeak && botReplyText) {
          setTimeout(() => speakBotReply(botReplyText, nextIdx), 60);
        }
        return nextArr;
      });
    } catch (err) {
      setMessages(prev => [...prev, {
        sender: "bot",
        text: "Sorry, I'm having trouble connecting right now. Please try again.",
      }]);
    } finally {
      setLoading(false);
    }
  };

  const handleSelectRoute = (mode, embedded_data) => {
    const stops = embedded_data.stops;
    if (stops && stops.length >= 2) {
      const source = stops[0];
      const destination = stops[stops.length - 1];
      triggerSearch(source, destination).then(() => {
        setSelected(mode);
      });
    }
  };

  const handleSelectPlace = (p, embedded_data) => {
    let startLoc = src || "Majestic";
    if (embedded_data && embedded_data.source) {
      startLoc = embedded_data.source;
    }
    const destLoc = `${p.name} (${p.lat}, ${p.lng})`;
    if (setSrc) setSrc(startLoc);
    if (setDst) setDst(destLoc);
    triggerSearch(startLoc, destLoc);
  };

  const toggleVoiceInput = () => {
    if (!speechSupported) {
      setVoiceError("Voice input requires Chrome, Edge, or Safari with Speech Recognition enabled.");
      return;
    }
    if (listening) {
      stopListening();
      return;
    }
    stopSpeaking();
    setVoiceError("");
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = "en-IN";
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    let latestTranscript = "";

    rec.onstart = () => setListening(true);
    rec.onresult = (event) => {
      let combined = "";
      let isFinal = false;
      for (let i = 0; i < event.results.length; i++) {
        combined += event.results[i][0].transcript;
        if (event.results[i].isFinal) isFinal = true;
      }
      latestTranscript = combined.trim();
      setInput(latestTranscript);
      if (isFinal && latestTranscript) {
        setListening(false);
        try { rec.stop(); } catch { }
        sendMessage(latestTranscript, { forceSpeak: true });
      }
    };
    rec.onerror = (ev) => {
      setListening(false);
      if (ev?.error === "not-allowed") {
        setVoiceError("Microphone permission denied. Please allow mic access in browser settings.");
      } else if (ev?.error !== "aborted" && ev?.error !== "no-speech") {
        setVoiceError("Could not capture audio cleanly. Please try again.");
      }
    };
    rec.onend = () => {
      setListening(false);
    };
    recognitionRef.current = rec;
    try {
      rec.start();
    } catch {
      setListening(false);
      setVoiceError("Unable to start microphone right now.");
    }
  };

  const handleCardClick = (msg) => {
    const embed = msg.embedded_data;
    const params = msg.parameters;

    let source = params?.source || embed?.source || embed?.from_stop;
    let destination = params?.destination || embed?.destination || embed?.to_stop;

    if (!source || !destination) {
      source = params?.source || "Majestic";
      destination = params?.destination || "Indiranagar";
    }

    triggerSearch(source, destination).then(() => {
      if (embed?.mode) {
        setSelected(embed.mode);
      }
    });
  };

  const chips = [
    { text: "Track bus 500-D live" },
    { text: "Pink Line operational stations" },
    { text: "Smart suggestions Majestic to Whitefield" },
    { text: "Show my Ride Calendar" },
    { text: "How much did I spend on rides?" },
    { text: "When does my driving license expire?" },
    { text: "Can I walk from Indiranagar to Domlur?" },
    { text: "Give me the schedule for route 356" },
    { text: "Ola fare from Majestic to Indiranagar" }
  ];

  return (
    <div style={{
      position: "fixed",
      bottom: isMobile ? "calc(74px + env(safe-area-inset-bottom, 0px))" : 24,
      right: isMobile ? 16 : 24,
      zIndex: 9999,
      fontFamily: "inherit"
    }}>
      {/* Floating Trigger */}
      {!open && (
        <button
          onClick={() => setOpen(true)}
          title="Open BengaluruGo AI Copilot"
          style={{
            height: isMobile ? 54 : 54,
            width: isMobile ? 54 : "auto",
            padding: isMobile ? 0 : "0 20px 0 16px",
            borderRadius: 999,
            background: "linear-gradient(135deg, #f97316, #8b5cf6)",
            border: "1.5px solid rgba(255, 255, 255, 0.22)",
            boxShadow: "0 10px 34px rgba(249, 115, 22, 0.38), 0 0 24px rgba(139, 92, 246, 0.28)",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 10,
            transition: "all 0.28s cubic-bezier(0.175, 0.885, 0.32, 1.275)",
            position: "relative",
            color: "white",
            fontFamily: "inherit"
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.transform = "scale(1.06) translateY(-3px)";
            e.currentTarget.style.boxShadow = "0 14px 42px rgba(249, 115, 22, 0.5), 0 0 32px rgba(139, 92, 246, 0.42)";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.transform = "none";
            e.currentTarget.style.boxShadow = "0 10px 34px rgba(249, 115, 22, 0.38), 0 0 24px rgba(139, 92, 246, 0.28)";
          }}
        >
          <Ic n="chat" s={isMobile ? 24 : 22} c="white" sw={2.2} />
          {!isMobile && (
            <span style={{ fontSize: 13.5, fontWeight: 800, letterSpacing: "0.01em" }}>AI Copilot</span>
          )}
          <span style={{ position: "absolute", top: 2, right: 4, width: 11, height: 11, borderRadius: "50%", background: C.green, border: "2px solid #08090f" }} />
        </button>
      )}

      {/* Full Top-to-Bottom Right Copilot Panel */}
      {open && (
        <div style={{
          position: "fixed",
          top: 0,
          right: 0,
          bottom: 0,
          ...(isMobile ? {
            left: 0,
            width: "100vw",
            height: "100dvh",
            borderRadius: 0,
          } : {
            width: expanded ? "min(760px, 64vw)" : "clamp(430px, 34vw, 540px)",
            maxWidth: "96vw",
            height: "100vh",
            borderRadius: "22px 0 0 22px",
            borderLeft: "1.5px solid rgba(249, 115, 22, 0.35)",
          }),
          background: "linear-gradient(180deg, rgba(16, 20, 36, 0.98) 0%, rgba(11, 14, 25, 0.99) 100%)",
          boxShadow: "-16px 0 56px rgba(0, 0, 0, 0.72), 0 0 36px rgba(139, 92, 246, 0.16)",
          display: "flex",
          flexDirection: "column",
          overflow: "hidden",
          backdropFilter: "blur(24px)",
          zIndex: 10050,
          animation: "chatDrawerSlideIn 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
          transition: "width 0.25s ease"
        }}>
          {/* Header */}
          <div style={{
            padding: "16px 20px",
            background: "linear-gradient(135deg, rgba(249, 115, 22, 0.14), rgba(139, 92, 246, 0.14), #0f1323)",
            borderBottom: `1.5px solid ${C.border}`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 40,
                height: 40,
                borderRadius: 14,
                background: "linear-gradient(135deg, #f97316, #8b5cf6)",
                boxShadow: "0 4px 16px rgba(249, 115, 22, 0.35)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: 19
              }}>
                🤖
              </div>
              <div>
                <div style={{ fontSize: 15, fontWeight: 800, color: C.text, letterSpacing: "-0.01em" }}>BengaluruGo AI Copilot</div>
                <div style={{ fontSize: 11, color: C.green, display: "flex", alignItems: "center", gap: 5, fontWeight: 600 }}>
                  <span style={{ width: 6, height: 6, borderRadius: "50%", background: C.green, boxShadow: "0 0 8px #22c55e" }} />
                  RIAR Verified • All Modes + Calendar + Vault
                </div>
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              {ttsSupported && (
                <button
                  onClick={() => {
                    if (voiceReplyEnabled) stopSpeaking();
                    setVoiceReplyEnabled(v => !v);
                  }}
                  title={voiceReplyEnabled ? "Mute automatic voice replies" : "Read chatbot answers aloud"}
                  style={{
                    background: voiceReplyEnabled ? "rgba(16, 185, 129, 0.16)" : "rgba(255,255,255,0.06)",
                    border: `1px solid ${voiceReplyEnabled ? "rgba(16, 185, 129, 0.45)" : C.border2}`,
                    borderRadius: 9,
                    color: voiceReplyEnabled ? "#34d399" : C.muted,
                    cursor: "pointer",
                    padding: "6px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: "inherit",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: 4
                  }}
                >
                  <span>{voiceReplyEnabled ? "🔊" : "🔇"}</span>
                  {!isMobile && <span>{voiceReplyEnabled ? "Voice On" : "Muted"}</span>}
                </button>
              )}
              <button
                onClick={resetChat}
                title="Start a fresh conversation"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: `1px solid ${C.border2}`,
                  borderRadius: 9,
                  color: C.text,
                  cursor: "pointer",
                  padding: "6px 10px",
                  fontSize: 11,
                  fontWeight: 700,
                  fontFamily: "inherit"
                }}
              >
                New Chat
              </button>
              {!isMobile && (
                <button
                  onClick={() => setExpanded((v) => !v)}
                  title={expanded ? "Dock side panel" : "Expand copilot width"}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: `1px solid ${C.border2}`,
                    borderRadius: 9,
                    color: C.text,
                    cursor: "pointer",
                    padding: "6px 10px",
                    fontSize: 11,
                    fontWeight: 700,
                    fontFamily: "inherit"
                  }}
                >
                  {expanded ? "Dock" : "Wide"}
                </button>
              )}
              <button
                onClick={() => { stopSpeaking(); stopListening(); setOpen(false); }}
                title="Close Copilot"
                style={{
                  background: "rgba(255,255,255,0.06)",
                  border: `1px solid ${C.border2}`,
                  borderRadius: 10,
                  color: C.muted,
                  cursor: "pointer",
                  padding: 6,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}
              >
                <Ic n="x" s={17} />
              </button>
            </div>
          </div>

          {/* Copilot Quick Feature Launcher Bar */}
          <div style={{
            padding: "9px 16px",
            borderBottom: `1px solid ${C.border}`,
            background: "rgba(10, 13, 24, 0.85)",
            display: "flex",
            gap: 6,
            overflowX: "auto",
            scrollbarWidth: "none"
          }}>
            {[
              { label: "🛰️ Live Bus Radar", query: "Track bus 500-D live" },
              { label: "🚇 Pink Line (6)", query: "Pink Line operational stations" },
              { label: "✨ Smart Combos", query: "Smart suggestions" },
              { label: "📅 Ride Calendar", query: "Show my Ride Calendar" },
              { label: "📊 Spend & CO₂", query: "How much did I spend on rides?" },
              { label: "☁️ Vault Quota", query: "Check my cloud storage quota in glovebox" }
            ].map((item) => (
              <button
                key={item.label}
                onClick={() => sendMessage(item.query)}
                style={{
                  flexShrink: 0,
                  padding: "5px 11px",
                  borderRadius: 999,
                  background: "rgba(139, 92, 246, 0.12)",
                  border: "1px solid rgba(139, 92, 246, 0.28)",
                  color: "#ddd6fe",
                  fontSize: 11,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit",
                  whiteSpace: "nowrap"
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div
            ref={scrollRef}
            style={{
              flex: 1,
              padding: "20px",
              overflowY: "auto",
              display: "flex",
              flexDirection: "column",
              gap: 16
            }}
          >
            {messages.map((m, idx) => (
              <div key={idx} style={{
                display: "flex",
                justifyContent: m.sender === "user" ? "flex-end" : "flex-start",
                alignItems: "flex-end",
                gap: 8
              }}>
                {m.sender === "bot" && (
                  <div style={{ fontSize: 16, marginBottom: 4 }}>🤖</div>
                )}
                <div style={{ display: "flex", flexDirection: "column", gap: 7, maxWidth: "88%" }}>
                  {m.sender === "bot" && (
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                      {(m.needs_clarification || m.rag_grounded || (m.sources && m.sources.length > 0)) ? (
                        <div style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: 5,
                          fontSize: 10,
                          fontWeight: 700,
                          color: m.needs_clarification ? "#f59e0b" : "#10b981",
                          background: m.needs_clarification ? "rgba(245, 158, 11, 0.14)" : "rgba(16, 185, 129, 0.12)",
                          border: m.needs_clarification ? "1px solid rgba(245, 158, 11, 0.35)" : "1px solid rgba(16, 185, 129, 0.25)",
                          padding: "2px 8px",
                          borderRadius: 12
                        }}>
                          <span>{m.needs_clarification ? "🧭 RIAR Clarify First" : "✓ RIAR Verified"}</span>
                        </div>
                      ) : <span />}
                      {ttsSupported && m.text && (
                        <button
                          onClick={() => speakingIdx === idx ? stopSpeaking() : speakBotReply(m.text, idx)}
                          style={{
                            background: speakingIdx === idx ? "rgba(239, 68, 68, 0.16)" : "rgba(255, 255, 255, 0.06)",
                            border: `1px solid ${speakingIdx === idx ? "rgba(239, 68, 68, 0.45)" : C.border2}`,
                            color: speakingIdx === idx ? "#fca5a5" : C.muted,
                            borderRadius: 999,
                            padding: "2px 8px",
                            fontSize: 10,
                            fontWeight: 700,
                            cursor: "pointer",
                            fontFamily: "inherit",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: 4
                          }}
                        >
                          {speakingIdx === idx ? "⏹ Stop" : "🔊 Listen"}
                        </button>
                      )}
                    </div>
                  )}
                  <div style={{
                    padding: "13px 16px",
                    borderRadius: m.sender === "user" ? "18px 18px 2px 18px" : "18px 18px 18px 2px",
                    background: m.sender === "user" ? "linear-gradient(135deg, #f97316, #ea580c)" : "rgba(23, 28, 48, 0.92)",
                    border: m.sender === "user" ? "none" : `1px solid ${C.border2}`,
                    color: C.text,
                    fontSize: 13.5,
                    lineHeight: 1.58,
                    whiteSpace: "pre-line",
                    boxShadow: m.sender === "user" ? "0 4px 14px rgba(249, 115, 22, 0.25)" : "0 4px 16px rgba(0, 0, 0, 0.22)"
                  }}>
                    {m.text}
                  </div>

                  {m.sender === "bot" && m.embedded_data && m.embedded_data.type === "comparison" && (
                    <>
                      <ComparisonDashboard data={m.embedded_data} onSelectRoute={(mode) => handleSelectRoute(mode, m.embedded_data)} />
                      
                      {/* Explore nearby category buttons row */}
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                        {[
                          { label: "🏛️ Tourist Spots", cat: "attraction" },
                          { label: "🍔 Restaurants", cat: "restaurant" },
                          { label: "☕ Cafes", cat: "cafe" },
                          { label: "🏨 Hotels", cat: "hotel" },
                          { label: "🛍️ Shopping", cat: "mall" },
                          { label: "🏥 Hospitals", cat: "hospital" }
                        ].map((item) => (
                          <button
                            key={item.cat}
                            onClick={() => {
                              const query = `Explore ${item.cat} near ${m.embedded_data.destination}`;
                              sendMessage(query);
                            }}
                            style={{
                              padding: "6px 12px",
                              background: "#1e293b",
                              border: "1px solid #334155",
                              borderRadius: 20,
                              color: "#e2e8f0",
                              fontSize: 10.5,
                              fontWeight: 700,
                              cursor: "pointer",
                              transition: "all 0.2s",
                              fontFamily: "inherit"
                            }}
                            onMouseEnter={(e) => e.currentTarget.style.background = "#273549"}
                            onMouseLeave={(e) => e.currentTarget.style.background = "#1e293b"}
                          >
                            {item.label}
                          </button>
                        ))}
                      </div>

                      {/* Display places if this is a combined travel + nearby query */}
                      {m.embedded_data.places && m.embedded_data.places.length > 0 && (
                        <NearbyPlacesDashboard
                          data={{
                            places: m.embedded_data.places,
                            location: m.embedded_data.destination,
                            is_live: !m.embedded_data.is_estimated
                          }}
                          onSelectPlace={(p) => handleSelectPlace(p, m.embedded_data)}
                        />
                      )}
                    </>
                  )}

                  {m.sender === "bot" && m.embedded_data && m.embedded_data.type === "nearby_places" && (
                    <NearbyPlacesDashboard data={m.embedded_data} onSelectPlace={(p) => handleSelectPlace(p, m.embedded_data)} />
                  )}

                  {/* Ambiguity / Clarification Choice Chips */}
                  {m.sender === "bot" && m.needs_clarification && Array.isArray(m.clarification_options) && m.clarification_options.length > 0 && (
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                      {m.clarification_options.map((opt, oIdx) => (
                        <button
                          key={oIdx}
                          onClick={() => sendMessage(opt)}
                          style={{
                            padding: "6px 11px",
                            background: "rgba(245, 158, 11, 0.14)",
                            border: "1px solid rgba(245, 158, 11, 0.45)",
                            borderRadius: 14,
                            color: "#fcd34d",
                            fontSize: 11,
                            fontWeight: 700,
                            cursor: "pointer",
                            fontFamily: "inherit"
                          }}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                  )}

                  {/* Embedded cards for different intents */}
                  {m.sender === "bot" && m.embedded_data && !["comparison", "nearby_places", "live_bus_tracking", "calendar_summary", "calendar_reminder_created", "dashboard_stats", "partner_insights", "metro_info", "glovebox_docs", "fare_guide", "weather", "budget_explore", "bus_timings"].includes(m.embedded_data.type) && m.intent !== "ride_cost" && m.intent !== "fuel_cost" && m.intent !== "nearest_stops" && m.intent !== "traffic_query" && m.embedded_data.cost !== undefined && (
                    <div
                      onClick={() => handleCardClick(m)}
                      style={{
                        background: `${MC[m.embedded_data.mode]?.color || C.accent}14`,
                        border: `1.5px solid ${(MC[m.embedded_data.mode]?.color || C.accent)}44`,
                        borderRadius: 12,
                        padding: 12,
                        cursor: "pointer",
                        display: "flex",
                        flexDirection: "column",
                        gap: 4,
                        transition: "all 0.2s",
                        marginTop: 4,
                        boxShadow: "0 4px 12px rgba(0,0,0,0.15)"
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.transform = "translateY(-2px)";
                        e.currentTarget.style.borderColor = MC[m.embedded_data.mode]?.color || C.accent;
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.transform = "none";
                        e.currentTarget.style.borderColor = `${(MC[m.embedded_data.mode]?.color || C.accent)}44`;
                      }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <span style={{ fontSize: 11, fontWeight: 800, color: MC[m.embedded_data.mode]?.color || C.accent, textTransform: "uppercase" }}>
                          {MC[m.embedded_data.mode]?.label || "Recommended Option"}
                        </span>
                        <span style={{ fontSize: 12, fontWeight: 900, color: C.text }}>
                          ₹{m.embedded_data.cost}
                        </span>
                      </div>
                      <div style={{ fontSize: 12, fontWeight: 700, color: C.text }}>
                        {m.parameters?.source || m.embedded_data.from_stop || "Trip"} → {m.parameters?.destination || m.embedded_data.to_stop || "Destination"}
                      </div>
                      <div style={{ fontSize: 11, color: C.muted, display: "flex", justifyContent: "space-between" }}>
                        <span>⏱️ {m.embedded_data.time} mins</span>
                        {m.embedded_data.transfers !== undefined && (
                          <span>🔄 {m.embedded_data.transfers} transfer(s)</span>
                        )}
                      </div>
                      <div style={{ fontSize: 10, color: C.accent, fontWeight: 800, textAlign: "right", marginTop: 4 }}>
                        Click to draw route on map 🗺️
                      </div>
                    </div>
                  )}

                  {/* Ride cost card */}
                  {m.sender === "bot" && m.intent === "ride_cost" && m.embedded_data && (
                    <div style={{
                      background: "#1a1530",
                      border: "1.5px solid #8b5cf644",
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 4,
                    }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#8b5cf6", textTransform: "uppercase", marginBottom: 6 }}>Ride-Hailing Estimate</div>
                      <div style={{ fontSize: 12, color: C.text, fontWeight: 700, marginBottom: 4 }}>
                        {m.parameters?.source} → {m.parameters?.destination}
                      </div>
                      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 4 }}>
                        {[["ola", "Ola", "#84cc16"], ["uber", "Uber", "#e2e8f0"], ["namma_yatri", "Namma Yatri", "#eab308"], ["rapido", "Rapido", "#ea580c"]].map(([pkey, label, clr]) =>
                          m.embedded_data.providers?.[pkey] && (
                            <div key={pkey} style={{ background: clr + "18", borderRadius: 8, padding: "6px 8px", border: `1px solid ${clr}33` }}>
                              <div style={{ fontSize: 10, fontWeight: 800, color: clr }}>{label}</div>
                              <div style={{ fontSize: 11, color: C.text }}>₹{m.embedded_data.providers[pkey][0]?.fare_min}–{m.embedded_data.providers[pkey][0]?.fare_max}</div>
                            </div>
                          )
                        )}
                      </div>
                      <div style={{ fontSize: 10, color: C.muted, marginTop: 6 }}>~{m.embedded_data.distance_km?.toFixed(1)} km • ~{m.embedded_data.duration_min && parseInt(m.embedded_data.duration_min)} min drive</div>
                    </div>
                  )}

                  {/* Fuel cost card */}
                  {m.sender === "bot" && m.intent === "fuel_cost" && m.embedded_data && (
                    <div style={{
                      background: "#0f1a12",
                      border: "1.5px solid #22c55e44",
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 4,
                    }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#22c55e", textTransform: "uppercase", marginBottom: 6 }}>⛽ Fuel Cost Estimate</div>
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                        <div>
                          <div style={{ fontSize: 18, fontWeight: 900, color: C.text }}>₹{m.embedded_data.cost}</div>
                          <div style={{ fontSize: 10, color: C.muted }}>Fuel cost</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 14, fontWeight: 700, color: "#22c55e" }}>{m.embedded_data.fuel_litres?.toFixed(2)} L</div>
                          <div style={{ fontSize: 10, color: C.muted }}>Fuel required</div>
                        </div>
                        <div style={{ textAlign: "right" }}>
                          <div style={{ fontSize: 13, color: C.text }}>{m.embedded_data.distance_km?.toFixed(1)} km</div>
                          <div style={{ fontSize: 10, color: C.muted }}>Distance</div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Nearest stops card */}
                  {m.sender === "bot" && m.intent === "nearest_stops" && m.embedded_data?.nearest && (
                    <div style={{
                      background: "#0d1624",
                      border: "1.5px solid #3b82f644",
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 4,
                    }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#3b82f6", textTransform: "uppercase", marginBottom: 6 }}>📍 Nearby Transit</div>
                      {m.embedded_data.nearest.bmtc?.slice(0, 2).map(([name, dist], i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.text, marginBottom: 3 }}>
                          <span>🚌 {name}</span>
                          <span style={{ color: C.muted }}>{dist.toFixed(2)} km</span>
                        </div>
                      ))}
                      {m.embedded_data.nearest.metro?.slice(0, 2).map(([name, dist], i) => (
                        <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: C.text, marginBottom: 3 }}>
                          <span>🚇 {name}</span>
                          <span style={{ color: C.muted }}>{dist.toFixed(2)} km</span>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Traffic status card */}
                  {m.sender === "bot" && m.intent === "traffic_query" && m.embedded_data?.congestion_level && (
                    <div style={{
                      background: m.embedded_data.congestion_level === "heavy" ? "#1a0a0a" : m.embedded_data.congestion_level === "moderate" ? "#1a150a" : "#0a1a12",
                      border: `1.5px solid ${m.embedded_data.congestion_level === "heavy" ? "#ef444444" : m.embedded_data.congestion_level === "moderate" ? "#f5c51844" : "#22c55e44"}`,
                      borderRadius: 12,
                      padding: 12,
                      marginTop: 4,
                      display: "flex",
                      alignItems: "center",
                      gap: 12
                    }}>
                      <div style={{ fontSize: 28 }}>{m.embedded_data.congestion_level === "heavy" ? "🔴" : m.embedded_data.congestion_level === "moderate" ? "🟡" : "🟢"}</div>
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: C.text }}>
                          {m.embedded_data.congestion_level === "heavy" ? "Heavy Traffic" : m.embedded_data.congestion_level === "moderate" ? "Moderate Traffic" : "Traffic Clear"}
                        </div>
                        {m.embedded_data.drive_time_min && <div style={{ fontSize: 11, color: C.muted }}>Drive time: ~{m.embedded_data.drive_time_min} mins</div>}
                        {m.embedded_data.transit_time && <div style={{ fontSize: 11, color: C.muted }}>Transit: ~{m.embedded_data.transit_time} mins</div>}
                      </div>
                    </div>
                  )}

                  {/* RIAR Live Bus Radar Card */}
                  {m.sender === "bot" && m.embedded_data?.type === "live_bus_tracking" && (
                    <div style={{ background: "#0d1b2a", border: "1.5px solid #0ea5e944", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#38bdf8", textTransform: "uppercase", marginBottom: 6 }}>
                        🛰️ Live BMTC Radar {m.embedded_data.route ? `• ${m.embedded_data.route}` : ""}
                      </div>
                      <div style={{ fontSize: 12, color: C.text, fontWeight: 700, marginBottom: 4 }}>
                        {m.embedded_data.active_count || 0} active bus(es) • {m.embedded_data.approaching_count || 0} approaching
                      </div>
                      {m.embedded_data.nearest_bus && (
                        <div style={{ fontSize: 11, color: "#7dd3fc" }}>
                          Nearest: {m.embedded_data.nearest_bus.vehicle_reg || m.embedded_data.nearest_bus.vehicle_id || "BMTC Bus"}
                          {m.embedded_data.nearest_bus.eta_min != null ? ` (~${m.embedded_data.nearest_bus.eta_min} min ETA)` : ""}
                        </div>
                      )}
                    </div>
                  )}

                  {/* RIAR Ride Calendar / Dashboard Spend Cards */}
                  {m.sender === "bot" && m.embedded_data?.type === "calendar_summary" && (
                    <div style={{ background: "#141128", border: "1.5px solid #a855f744", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#c084fc", textTransform: "uppercase", marginBottom: 6 }}>
                        📅 Ride Calendar (GPS Verified Only)
                      </div>
                      <div style={{ fontSize: 12, color: C.text, fontWeight: 700 }}>
                        {m.embedded_data.completed_count || 0} GPS-completed ride(s) • {m.embedded_data.reminders_count || 0} active reminder(s)
                      </div>
                      {(m.embedded_data.reminders || []).slice(0, 2).map((r, rIdx) => (
                        <div key={rIdx} style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                          • {r.ride_date} {r.ride_time ? `@ ${r.ride_time}` : ""} — {r.note}
                        </div>
                      ))}
                    </div>
                  )}

                  {m.sender === "bot" && m.embedded_data?.type === "dashboard_stats" && (
                    <div style={{ background: "#0d1f18", border: "1.5px solid #10b98144", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#34d399", textTransform: "uppercase", marginBottom: 6 }}>
                        📊 Verified Spend & Impact
                      </div>
                      <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, fontWeight: 800, color: C.text }}>
                        <span>{m.embedded_data.total_completed || 0} Rides</span>
                        <span>₹{m.embedded_data.total_spent || 0} Spent</span>
                        <span>{m.embedded_data.total_co2_saved || 0} kg CO₂</span>
                      </div>
                    </div>
                  )}

                  {/* RIAR Smart Partner Insights Card */}
                  {m.sender === "bot" && m.embedded_data?.type === "partner_insights" && (
                    <div style={{ background: "#1b1422", border: "1.5px solid #f472b644", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#f472b6", textTransform: "uppercase", marginBottom: 6 }}>
                        ✨ Smart Partner Strategies ({m.embedded_data.passengers || 1} pax)
                      </div>
                      {(m.embedded_data.insights || []).slice(0, 3).map((ins, iIdx) => (
                        <div key={iIdx} style={{ fontSize: 11, color: C.text, marginBottom: 4 }}>
                          <strong style={{ color: "#f9a8d4" }}>{ins.partner}:</strong> {ins.headline}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* RIAR Metro Pink Line Card */}
                  {m.sender === "bot" && m.embedded_data?.type === "metro_info" && (
                    <div style={{ background: "#231022", border: "1.5px solid #ec489944", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#f472b6", textTransform: "uppercase", marginBottom: 6 }}>
                        🚇 Pink Line Operational Stations (6/18 Open)
                      </div>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 4 }}>
                        {(m.embedded_data.pink_line_operational_stations || []).map((st) => (
                          <span key={st} style={{ fontSize: 10, padding: "2px 7px", borderRadius: 10, background: "rgba(236,72,153,0.18)", border: "1px solid rgba(236,72,153,0.4)", color: "#fbcfe8" }}>
                            {st}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* RIAR Glovebox Quota Card */}
                  {m.sender === "bot" && m.embedded_data?.type === "glovebox_docs" && m.embedded_data?.doc_quota && (
                    <div style={{ background: "#0d1626", border: "1.5px solid #38bdf844", borderRadius: 12, padding: 12, marginTop: 4 }}>
                      <div style={{ fontSize: 11, fontWeight: 800, color: "#38bdf8", textTransform: "uppercase", marginBottom: 6 }}>
                        ☁️ Cloud Vault Reserved Space
                      </div>
                      <div style={{ fontSize: 11, color: C.text }}>
                        {(m.embedded_data.doc_quota.used_bytes / 1024).toFixed(1)} KB / {m.embedded_data.doc_quota.reserved_mb ?? ((m.embedded_data.doc_quota.reserved_bytes ?? m.embedded_data.doc_quota.quota_bytes ?? 0) / (1024 * 1024)).toFixed(0)} MB used ({m.embedded_data.doc_quota.used_percent}%)
                      </div>
                    </div>
                  )}

                  {/* Project Feature Navigation CTA */}
                  {m.sender === "bot" && m.feature_action && onNavigateFeature && (
                    <button
                      onClick={() => onNavigateFeature(m.feature_action)}
                      style={{
                        alignSelf: "flex-start",
                        marginTop: 4,
                        padding: "6px 12px",
                        borderRadius: 10,
                        border: "1px solid rgba(56, 189, 248, 0.45)",
                        background: "rgba(56, 189, 248, 0.14)",
                        color: "#7dd3fc",
                        fontSize: 11,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit"
                      }}
                    >
                      {m.feature_action.label || "Open in BengaluruGo →"}
                    </button>
                  )}
                </div>
              </div>
            ))}

            {loading && (
              <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
                <div style={{ fontSize: 16 }}>🤖</div>
                <div style={{
                  padding: "12px 18px",
                  borderRadius: "18px 18px 18px 2px",
                  background: C.card,
                  border: `1px solid ${C.border}`,
                  display: "flex",
                  gap: 4,
                  alignItems: "center"
                }}>
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.muted, animation: "bounce 1.4s infinite ease-in-out both" }} />
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.muted, animation: "bounce 1.4s infinite ease-in-out both 0.2s" }} />
                  <div style={{ width: 6, height: 6, borderRadius: "50%", background: C.muted, animation: "bounce 1.4s infinite ease-in-out both 0.4s" }} />
                </div>
              </div>
            )}
          </div>

          {/* Suggestion Chips */}
          <div style={{
            padding: "8px 16px",
            display: "flex",
            flexDirection: "column",
            gap: 6,
            borderTop: `1px solid ${C.border}`,
            background: "#0d0f1a"
          }}>
            <div style={{ fontSize: 10, fontWeight: 700, color: C.muted, textTransform: "uppercase", letterSpacing: "0.03em" }}>Try asking</div>
            <div style={{
              display: "flex",
              gap: 6,
              overflowX: "auto",
              paddingBottom: 4,
              whiteSpace: "nowrap",
              scrollbarWidth: "none"
            }}>
              {chips.map((c, i) => (
                <button
                  key={i}
                  onClick={() => sendMessage(c.text)}
                  style={{
                    background: C.card,
                    border: `1px solid ${C.border2}`,
                    borderRadius: 14,
                    padding: "6px 12px",
                    color: C.text,
                    fontSize: 11,
                    fontWeight: 600,
                    cursor: "pointer",
                    fontFamily: "inherit",
                    transition: "all 0.2s"
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = C.accent;
                    e.currentTarget.style.background = "#1c2238";
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = C.border2;
                    e.currentTarget.style.background = C.card;
                  }}
                >
                  {c.text}
                </button>
              ))}
            </div>
          </div>

          {/* Voice Status / Error Strip */}
          {(listening || speakingIdx !== null || voiceError) && (
            <div style={{
              padding: "7px 16px",
              borderTop: `1px solid ${C.border}`,
              background: listening ? "rgba(239, 68, 68, 0.1)" : speakingIdx !== null ? "rgba(16, 185, 129, 0.1)" : "rgba(245, 158, 11, 0.1)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              fontSize: 11.5,
              fontWeight: 700,
              color: listening ? "#fca5a5" : speakingIdx !== null ? "#6ee7b7" : "#fcd34d"
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                {(listening || speakingIdx !== null) && (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 2, height: 14 }}>
                    {[0, 1, 2, 3].map((b) => (
                      <span
                        key={b}
                        style={{
                          width: 3,
                          height: 12,
                          borderRadius: 999,
                          background: listening ? "#ef4444" : "#10b981",
                          animation: `voiceWaveBar 0.8s ease-in-out infinite ${b * 0.15}s`
                        }}
                      />
                    ))}
                  </span>
                )}
                <span>
                  {listening
                    ? "Listening... speak naturally (en-IN)"
                    : speakingIdx !== null
                      ? "Speaking response..."
                      : voiceError}
                </span>
              </div>
              {speakingIdx !== null && (
                <button
                  onClick={stopSpeaking}
                  style={{
                    background: "rgba(255,255,255,0.1)",
                    border: "none",
                    borderRadius: 6,
                    color: "#fff",
                    padding: "3px 8px",
                    fontSize: 10.5,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  Stop Audio
                </button>
              )}
            </div>
          )}

          {/* Input Form with Mic Voice Input */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              sendMessage(input);
            }}
            style={{
              padding: "14px 16px",
              borderTop: `1px solid ${C.border}`,
              background: "#0f1322",
              display: "flex",
              alignItems: "center",
              gap: 8
            }}
          >
            <button
              type="button"
              onClick={toggleVoiceInput}
              title={listening ? "Stop voice input" : "Speak query by voice"}
              style={{
                width: 42,
                height: 42,
                borderRadius: 12,
                border: listening ? "1.5px solid #ef4444" : `1px solid ${C.border2}`,
                background: listening ? "rgba(239, 68, 68, 0.22)" : "rgba(255, 255, 255, 0.06)",
                color: listening ? "#f87171" : "#e2e8f0",
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                flexShrink: 0,
                animation: listening ? "micPulseRing 1.4s infinite" : "none"
              }}
              aria-label={listening ? "Stop voice input" : "Start voice input"}
            >
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" />
                <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
                <line x1="12" x2="12" y1="19" y2="22" />
              </svg>
            </button>
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={listening ? "Listening..." : "Ask or speak route, live bus, Metro, Ola/Uber fare..."}
              style={{
                flex: 1,
                background: "rgba(9, 11, 20, 0.9)",
                border: `1px solid ${listening ? "rgba(239, 68, 68, 0.55)" : C.border2}`,
                borderRadius: 12,
                padding: "11px 14px",
                color: C.text,
                fontSize: 13,
                outline: "none",
                fontFamily: "inherit"
              }}
            />
            <button
              type="submit"
              style={{
                background: "linear-gradient(135deg, #f97316, #ea580c)",
                border: "none",
                borderRadius: 12,
                color: "white",
                padding: "11px 16px",
                fontSize: 12.5,
                fontWeight: 800,
                cursor: "pointer",
                fontFamily: "inherit",
                flexShrink: 0
              }}
            >
              Send
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   JOURNEY CONTEXT BANNER (Location, Traffic & Weather ETA)
───────────────────────────────────────────────────────────── */
function JourneyContextBanner({ journey, traffic, weather }) {
  const [showWeatherDetails, setShowWeatherDetails] = useState(false);
  if (!journey && !traffic && !weather) return null;

  const levelColors = {
    SEVERE: { bg: "rgba(239, 68, 68, 0.12)", text: "#ef4444", border: "rgba(239, 68, 68, 0.3)", label: "Severe Traffic" },
    HIGH: { bg: "rgba(239, 68, 68, 0.12)", text: "#ef4444", border: "rgba(239, 68, 68, 0.3)", label: "Heavy Traffic" },
    MODERATE: { bg: "rgba(245, 158, 11, 0.12)", text: "#f59e0b", border: "rgba(245, 158, 11, 0.3)", label: "Moderate Traffic" },
    LOW: { bg: "rgba(16, 185, 129, 0.12)", text: "#10b981", border: "rgba(16, 185, 129, 0.3)", label: "Low Traffic" }
  };

  const tLevel = traffic?.level || "LOW";
  const tStyle = levelColors[tLevel] || levelColors.LOW;

  const origW = weather?.origin;
  const destW = weather?.destination;
  const checkpoints = weather?.checkpoints || [];

  return (
    <div className="journey-glow-card" style={{
      background: `linear-gradient(135deg, ${C.card} 0%, ${C.surface} 100%)`,
      border: `1.5px solid rgba(124, 58, 237, 0.35)`,
      borderRadius: 18,
      padding: "12px 16px",
      marginBottom: 16,
      boxShadow: "0 0 24px rgba(124, 58, 237, 0.10), 0 6px 20px rgba(0, 0, 0, 0.04)",
      display: "flex",
      flexDirection: "column",
      gap: 10,
      animation: "fadeIn 0.3s ease-out both"
    }}>
      {/* Sleek Context Summary Row */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          {/* Traffic Pill */}
          {traffic && (
            <div style={{
              background: tStyle.bg, color: tStyle.text, border: `1px solid ${tStyle.border}`,
              padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 800, display: "flex", alignItems: "center", gap: 5
            }}>
              <span>🚦</span>
              <span>{tStyle.label} {traffic.delay_min > 0 ? `(+${traffic.delay_min}m delay)` : ""}</span>
            </div>
          )}

          {/* Weather summary pill */}
          {weather && destW && (
            <div style={{
              background: "rgba(59, 130, 246, 0.08)", color: "#1d4ed8", border: "1px solid rgba(59, 130, 246, 0.25)",
              padding: "4px 10px", borderRadius: 8, fontSize: 11, fontWeight: 700, display: "flex", alignItems: "center", gap: 5
            }}>
              <span>🌦️</span>
              <span>{destW.temperature}°C • {destW.rain_probability}% rain ({destW.condition || "Clear"})</span>
            </div>
          )}

          {/* Departure & Arrival ETA */}
          {journey && (
            <div style={{ fontSize: 11, color: "#6b7280", fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <span>⏱️ Departs {journey.departure_time || "Now"} • ETA ~{journey.estimated_arrival_time || "ETA"} ({journey.estimated_duration_min} min travel)</span>
            </div>
          )}
        </div>

        {/* Expand/Collapse Weather Route Details */}
        {weather && (
          <button
            onClick={() => setShowWeatherDetails(!showWeatherDetails)}
            style={{
              background: showWeatherDetails ? "rgba(124, 58, 237, 0.1)" : "transparent",
              border: `1px solid ${showWeatherDetails ? "#7c3aed" : "#e5e7eb"}`,
              borderRadius: 8,
              padding: "4px 10px",
              fontSize: 11,
              fontWeight: 700,
              color: showWeatherDetails ? "#7c3aed" : "#6b7280",
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 4,
              fontFamily: "inherit",
              transition: "all 0.2s"
            }}
          >
            <span>{showWeatherDetails ? "Hide Route Weather ▲" : "Weather Along Route ▼"}</span>
          </button>
        )}
      </div>

      {/* Expandable Corridor Checkpoints & Advisory */}
      {showWeatherDetails && weather && (
        <div style={{ background: "#ffffff", border: "1px solid #f3f4f6", borderRadius: 12, padding: "12px 14px", marginTop: 4 }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
            <div style={{ fontSize: 11, fontWeight: 800, color: "#374151", letterSpacing: "0.03em", textTransform: "uppercase", display: "flex", alignItems: "center", gap: 6 }}>
              <span>🌦️</span> Weather Along Route (Location & ETA Aware)
            </div>
            <span style={{ fontSize: 10, fontWeight: 700, color: "#3b82f6", background: "#eff6ff", padding: "3px 10px", borderRadius: 8, border: "1px solid #dbeafe" }}>
              {weather.type === "forecast" ? `Forecast for ${weather.estimated_arrival_time}` : "Live Weather"}
            </span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", fontSize: 11.5 }}>
            {/* Origin */}
            {origW && (
              <div style={{ display: "flex", flexDirection: "column", gap: 2, background: "#f9fafb", padding: "6px 10px", borderRadius: 8, border: "1px solid #f3f4f6" }}>
                <span style={{ fontSize: 9.5, color: "#6b7280", fontWeight: 700 }}>Starting Point ({weather.departure_time})</span>
                <span style={{ fontWeight: 800, color: "#111827" }}>
                  {origW.temperature}°C • {origW.rain_probability}% rain ({origW.condition})
                </span>
              </div>
            )}

            {/* Checkpoints */}
            {checkpoints.map((cp, idx) => (
              <Fragment key={idx}>
                <span style={{ color: "#9ca3af", fontWeight: 800 }}>→</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 2, background: "#f9fafb", padding: "6px 10px", borderRadius: 8, border: "1px solid #f3f4f6" }}>
                  <span style={{ fontSize: 9.5, color: "#6b7280", fontWeight: 700 }}>{cp.name} ({cp.eta})</span>
                  <span style={{ fontWeight: 800, color: "#111827" }}>
                    {cp.weather.temperature}°C • {cp.weather.rain_probability}% rain
                  </span>
                </div>
              </Fragment>
            ))}

            {/* Destination */}
            {destW && (
              <>
                <span style={{ color: "#9ca3af", fontWeight: 800 }}>→</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 2, background: "#eff6ff", padding: "6px 10px", borderRadius: 8, border: "1px solid #dbeafe" }}>
                  <span style={{ fontSize: 9.5, color: "#2563eb", fontWeight: 700 }}>Destination ETA ({weather.estimated_arrival_time})</span>
                  <span style={{ fontWeight: 800, color: "#1e40af" }}>
                    {destW.temperature}°C • {destW.rain_probability}% rain ({destW.condition})
                  </span>
                </div>
              </>
            )}
          </div>

          {/* Advisory Banner */}
          {weather?.advisory && (
            <div style={{
              marginTop: 10,
              background: weather.weather_change_detected ? "rgba(245, 158, 11, 0.08)" : "rgba(59, 130, 246, 0.08)",
              border: `1px solid ${weather.weather_change_detected ? "rgba(245, 158, 11, 0.3)" : "rgba(59, 130, 246, 0.3)"}`,
              borderRadius: 8,
              padding: "8px 12px",
              fontSize: 11,
              fontWeight: 600,
              color: weather.weather_change_detected ? "#92400e" : "#1e40af",
              lineHeight: "1.4",
              display: "flex",
              alignItems: "center",
              gap: 8
            }}>
              {weather.advisory}
            </div>
          )}

          {/* Outdoor Comfort Note */}
          {weather?.outdoor_comfort_note && (
            <div style={{ marginTop: 6, fontSize: 10.5, color: "#d97706", fontWeight: 700, display: "flex", alignItems: "center", gap: 6, background: "#fffbeb", padding: "6px 10px", borderRadius: 8, border: "1px solid #fef3c7" }}>
              <span>🌡️</span> {weather.outdoor_comfort_note}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

/* ─────────────────────────────────────────────────────────────
   EXPLAINABLE AI (XAI) & SMART RANKER PANEL
───────────────────────────────────────────────────────────── */
function AIRecommendationsPanel({
  recommendations,
  results,
  selected,
  setSelected,
  mc,
  selectedCabVehicle,
  setSelectedCabVehicle,
  selectedMultimodalOption,
  setSelectedMultimodalOption
}) {
  const [showAllExplanations, setShowAllExplanations] = useState(false);

  if (!recommendations || recommendations.length === 0) return null;

  const modeColors = {
    bmtc: { color: "#7c3aed", bg: "rgba(124, 58, 237, 0.08)", icon: "bus", label: "BMTC Bus" },
    metro: { color: "#3b82f6", bg: "rgba(59, 130, 246, 0.08)", icon: "metro", label: "Namma Metro" },
    cab: { color: "#f59e0b", bg: "rgba(245, 158, 11, 0.08)", icon: "cab", label: "Cab / Auto" },
    car: { color: "#10b981", bg: "rgba(16, 185, 129, 0.08)", icon: "car", label: "Own Vehicle" },
    multimodal: { color: "#ec4899", bg: "rgba(236, 72, 153, 0.08)", icon: "transfer", label: "Multimodal Transit" },
    walk: { color: "#06b6d4", bg: "rgba(6, 182, 212, 0.08)", icon: "walk", label: "Walking" }
  };

  // Find recommendation corresponding to the currently selected mode, or default to top #1
  const activeRec = recommendations.find(r => r.mode === selected) || recommendations[0];
  const activeConfig = modeColors[activeRec?.mode] || { color: C.accent, bg: "rgba(124, 58, 237, 0.08)", icon: "bus", label: activeRec?.mode };
  const activeData = results[activeRec?.mode] || {};
  const activeRank = recommendations.findIndex(r => r.mode === activeRec?.mode) + 1;

  return (
    <div className="journey-glow-card journey-aurora-banner" style={{
      background: `linear-gradient(135deg, ${C.card} 0%, rgba(124, 58, 237, 0.08) 55%, rgba(16, 185, 129, 0.06) 100%)`,
      border: `1.5px solid ${activeConfig.color || C.accent}55`,
      borderRadius: 20,
      padding: "16px 18px",
      marginTop: 0,
      marginBottom: 16,
      boxShadow: `0 0 28px ${activeConfig.color || C.accent}1a, 0 10px 28px rgba(0,0,0,0.06)`,
      animation: "fadeIn 0.4s ease-out both"
    }}>
      {/* Title & Badge */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 32, height: 32, borderRadius: 8,
            background: "linear-gradient(135deg, #7c3aed, #ec4899)",
            display: "flex", alignItems: "center", justifyContent: "center",
            boxShadow: "rgba(124, 58, 237, 0.2) 0 3px 8px"
          }}>
            <span style={{ fontSize: 16 }}>🤖</span>
          </div>
          <div>
            <div style={{ fontWeight: 900, fontSize: 14, color: "#1e1b24", letterSpacing: "-0.01em", lineHeight: "1.1" }}>
              U-Transit AI Smart Ranker
            </div>
            <div style={{ fontSize: 9.5, color: C.muted, textTransform: "uppercase", letterSpacing: "0.05em", fontWeight: 700, marginTop: 2 }}>
              Explainable AI (XAI) & Top-K Routing
            </div>
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ background: "rgba(124, 58, 237, 0.08)", color: "#7c3aed", padding: "4px 10px", borderRadius: 8, fontSize: 10.5, fontWeight: 700 }}>
            ✨ Gemini Powered
          </div>
          <button
            onClick={() => setShowAllExplanations(!showAllExplanations)}
            style={{
              background: showAllExplanations ? "rgba(124, 58, 237, 0.1)" : "#f9fafb",
              border: `1px solid ${showAllExplanations ? "#7c3aed" : "#e5e7eb"}`,
              color: showAllExplanations ? "#7c3aed" : C.muted,
              fontSize: 10.5,
              fontWeight: 700,
              cursor: "pointer",
              fontFamily: "inherit",
              padding: "4px 9px",
              borderRadius: 6,
              transition: "all 0.2s"
            }}
          >
            {showAllExplanations ? "Focus View ▲" : "Compare All Modes ▼"}
          </button>
        </div>
      </div>

      {/* Top-K Quick Ranking Pills */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))", gap: 8, marginBottom: 12 }}>
        {recommendations.slice(0, 4).map((rec, idx) => {
          const cfg = modeColors[rec.mode] || { color: C.accent, bg: "rgba(124, 58, 237, 0.08)", icon: "bus", label: rec.mode };
          const isSel = selected === rec.mode;
          const actual = results[rec.mode] || {};
          return (
            <div
              key={rec.mode}
              onClick={() => setSelected(rec.mode)}
              style={{
                background: isSel ? `${cfg.color}10` : "#f9fafb",
                border: `1.5px solid ${isSel ? cfg.color : "#eef0f6"}`,
                borderRadius: 12,
                padding: "8px 10px",
                cursor: "pointer",
                transition: "all 0.2s",
                display: "flex",
                flexDirection: "column",
                gap: 3,
                boxShadow: isSel ? `0 4px 14px ${cfg.color}18` : "none"
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                <span style={{
                  fontSize: 9.5, fontWeight: 900,
                  background: idx === 0 ? "#fef08a" : "#e5e7eb",
                  color: idx === 0 ? "#854d0e" : "#4b5563",
                  padding: "1px 6px", borderRadius: 6
                }}>
                  #{idx + 1}
                </span>
                <span style={{ fontSize: 9.5, fontWeight: 800, color: cfg.color }}>
                  {rec.score}% MATCH
                </span>
              </div>
              <div style={{ fontWeight: 800, fontSize: 12, color: "#1e1b24", display: "flex", alignItems: "center", gap: 4 }}>
                <Ic n={cfg.icon} s={13} c={cfg.color} />
                <span>{cfg.label}</span>
              </div>
              <div style={{ fontSize: 10.5, color: "#64748b", fontWeight: 600 }}>
                ₹{actual.cost || 0} • {actual.time || 0}m
              </div>
            </div>
          );
        })}
      </div>

      {/* Active Mode XAI Insight Box */}
      {activeRec && (
        <div style={{
          background: "#fafafa",
          border: `1px solid #f1f1f5`,
          borderLeft: `4px solid ${activeConfig.color || C.accent}`,
          borderRadius: 12,
          padding: "10px 14px",
          fontSize: 12,
          color: "#374151"
        }}>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6, flexWrap: "wrap", gap: 6 }}>
            <span style={{ fontWeight: 800, color: activeConfig.color, fontSize: 12, display: "flex", alignItems: "center", gap: 5 }}>
              <span>💡</span> Why AI recommends <strong>{activeConfig.label}</strong> (#{activeRank} Ranked Option)
            </span>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 11, fontWeight: 700, color: "#6b7280" }}>
              <span>💰 ₹{activeData.cost || 0}</span>
              <span>⏱️ {activeData.time || 0}m</span>
              <span>🌿 {activeRec.emissions || 0}g CO₂</span>
            </div>
          </div>
          <div style={{ lineHeight: "17px", color: "#4b5563", fontSize: 11.5 }}>
            {activeRec.explanation}
          </div>

          {/* Criteria Breakdown Progress */}
          {activeRec.details && (
            <div style={{ marginTop: 8, paddingTop: 8, borderTop: "1px solid #f1f1f5", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(110px, 1fr))", gap: 6 }}>
              {[
                { label: "⚡ Speed", score: activeRec.details.time_score || 85, color: "#3b82f6" },
                { label: "💰 Economy", score: activeRec.details.cost_score || 80, color: "#10b981" },
                { label: "🎯 Comfort", score: activeRec.details.comfort_score || 75, color: "#8b5cf6" },
                { label: "🌿 Eco Rating", score: activeRec.details.eco_score || 90, color: "#059669" },
                { label: "⛈️ Weather", score: activeRec.details.weather_score || 85, color: "#ea580c" }
              ].map(item => (
                <div key={item.label} style={{ background: "#ffffff", padding: "4px 8px", borderRadius: 6, border: "1px solid #eef0f6" }}>
                  <div style={{ display: "flex", justifyContent: "space-between", fontSize: 9.5, fontWeight: 700, color: "#6b7280" }}>
                    <span>{item.label}</span>
                    <span style={{ color: item.color }}>{item.score}%</span>
                  </div>
                  <div style={{ height: 3, background: "#f3f4f6", borderRadius: 2, marginTop: 3 }}>
                    <div style={{ width: `${item.score}%`, height: "100%", background: item.color, borderRadius: 2 }} />
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeRec.data_sources && (
            <div style={{ marginTop: 6, paddingTop: 6, borderTop: "1px solid #f1f1f5", fontSize: 10, color: "#6b7280", display: "flex", gap: 8, flexWrap: "wrap" }}>
              <span>📊 <strong>Sources:</strong></span>
              <span>🚦 {activeRec.data_sources.traffic}</span>
              <span>🌧️ {activeRec.data_sources.weather}</span>
              <span>🚌 {activeRec.data_sources.bmtc}</span>
              <span>🚕 {activeRec.data_sources.fare}</span>
            </div>
          )}
        </div>
      )}

      {/* Expanded view for all explanations if requested */}
      {showAllExplanations && (
        <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 10 }}>
          {recommendations.slice(0, 4).map((rec, idx) => {
            const cfg = modeColors[rec.mode] || { color: C.accent, label: rec.mode };
            return (
              <div key={rec.mode} style={{
                background: "#ffffff",
                border: `1px solid #f1f1f5`,
                borderLeft: `4px solid ${cfg.color}`,
                borderRadius: 8,
                padding: "8px 12px",
                fontSize: 11.5
              }}>
                <div style={{ fontWeight: 800, color: cfg.color, marginBottom: 2, display: "flex", justifyContent: "space-between" }}>
                  <span>#{idx + 1} {cfg.label}</span>
                  <span>{rec.score}% Match</span>
                </div>
                <div style={{ color: "#4b5563", lineHeight: "16px", fontSize: 11 }}>{rec.explanation}</div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function LandingPage({ onLoginClick, onSignUpClick, isMobile = false }) {
  const scrollToSection = (id) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: "smooth" });
  };

  const services = [
    { name: "Bus", desc: "Best coverage", price: "₹ 25 - 50", icon: "bus", color: "#3b82f6", bg: "rgba(59, 130, 246, 0.08)" },
    { name: "Metro", desc: "Fast & reliable", price: "₹ 30 - 60", icon: "metro", color: "#8b5cf6", bg: "rgba(139, 92, 246, 0.08)" },
    { name: "Cabs", desc: "Door to door", price: "₹ 200 - 450", icon: "cab", color: "#f59e0b", bg: "rgba(245, 158, 11, 0.08)" },
    { name: "Personal Vehicle", desc: "Drive your way", price: "₹ 120 - 250*", note: "Toll & Fuel", icon: "car", color: "#10b981", bg: "rgba(16, 185, 129, 0.08)" },
    { name: "Multi-Modal", desc: "Best of all", price: "Save time & money", icon: "transfer", color: "#ec4899", bg: "rgba(236, 72, 153, 0.08)" },
  ];

  const whyChooseUs = [
    { title: "Real-time Updates", desc: "Live tracking of buses, metros and traffic conditions.", icon: "clock", color: "#8b5cf6", bg: "#f5f3ff" },
    { title: "Smart Suggestions", desc: "AI-powered route suggestions for time & cost savings.", icon: "sparkles", color: "#ec4899", bg: "#fdf2f8" },
    { title: "Multi-Modal Options", desc: "Compare and choose the best from multiple transport modes.", icon: "transfer", color: "#10b981", bg: "#ecfdf5" },
    { title: "Fare Estimation", desc: "Get accurate fare estimates across all transport options.", icon: "now", color: "#f59e0b", bg: "#fffbeb" },
    { title: "Easy & Accessible", desc: "User-friendly interface for a seamless travel experience.", icon: "user", color: "#3b82f6", bg: "#eff6ff" },
  ];

  const stats = [
    { val: "10M+", label: "Happy Travelers", icon: "users" },
    { val: "5000+", label: "BMTC Buses", icon: "bus" },
    { val: "2", label: "Metro Lines", icon: "metro" },
    { val: "1000+", label: "Daily Routes", icon: "route" },
    { val: "24/7", label: "AI Support", icon: "chat" },
  ];

  return (
    <div style={{ background: "#f8fafc", color: "#1e293b", fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif", minHeight: "100vh", display: "flex", flexDirection: "column", overflowX: "hidden", maxWidth: "100vw" }}>
      
      {/* Header */}
      <header style={{
        background: "#ffffff",
        borderBottom: "1px solid #f1f5f9",
        padding: isMobile ? "0 16px" : "0 40px",
        height: isMobile ? 64 : 76,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        position: "sticky",
        top: 0,
        zIndex: 100,
        boxShadow: "0 1px 3px rgba(0,0,0,0.02)"
      }}>
        {/* Logo */}
        <div style={{ display: "flex", alignItems: "center", gap: 10, cursor: "pointer" }} onClick={() => scrollToSection("home")}>
          <div style={{
            width: isMobile ? 38 : 44,
            height: isMobile ? 38 : 44,
            borderRadius: isMobile ? 12 : 14,
            background: "linear-gradient(135deg, #7c3aed, #ec4899)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            boxShadow: "rgba(124, 58, 237, 0.25) 0 8px 16px"
          }}>
            <Ic n="bus" s={isMobile ? 18 : 20} c="white" sw={2.2} />
          </div>
          <div>
            <div style={{ fontWeight: 800, fontSize: isMobile ? 14 : 16, color: "#1e1b24", letterSpacing: "-0.02em", lineHeight: "1.2" }}>Bengaluru</div>
            <div style={{ fontSize: isMobile ? 10 : 11, color: "#64748b", fontWeight: 600 }}>Transport Navigator</div>
            <div style={{ fontSize: 9, color: "#7c3aed", fontWeight: 700, letterSpacing: "0.05em", marginTop: 2 }}>SMART. CONNECTED.</div>
          </div>
        </div>

        {/* Navigation Links (Desktop only) */}
        {!isMobile && (
          <nav style={{ display: "flex", alignItems: "center", gap: 28, marginLeft: "auto", marginRight: 40 }}>
            {["Home", "Features", "Routes", "Services", "About Us", "Contact"].map((item) => {
              const sectionMap = {
                "Home": "home",
                "Features": "features",
                "Routes": "services",
                "Services": "services",
                "About Us": "about",
                "Contact": "footer"
              };
              const id = sectionMap[item];
              return (
                <button
                  key={item}
                  onClick={() => scrollToSection(id)}
                  style={{
                    background: "none",
                    border: "none",
                    fontSize: 14,
                    fontWeight: 600,
                    color: item === "Home" ? "#7c3aed" : "#64748b",
                    cursor: "pointer",
                    padding: "8px 4px",
                    borderBottom: item === "Home" ? "2px solid #7c3aed" : "2px solid transparent",
                    transition: "all 0.2s"
                  }}
                  onMouseEnter={e => { e.currentTarget.style.color = "#7c3aed"; }}
                  onMouseLeave={e => { if (item !== "Home") e.currentTarget.style.color = "#64748b"; }}
                >
                  {item}
                </button>
              );
            })}
          </nav>
        )}

        {/* Authentication Buttons */}
        <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 8 : 12, marginLeft: isMobile ? "auto" : 0 }}>
          <button
            onClick={onLoginClick}
            style={{
              background: "none",
              border: "1.5px solid #e2e8f0",
              borderRadius: isMobile ? 10 : 12,
              padding: isMobile ? "8px 12px" : "10px 20px",
              color: "#1e293b",
              fontWeight: 700,
              fontSize: isMobile ? 12 : 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              transition: "all 0.2s"
            }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = "#7c3aed"; e.currentTarget.style.color = "#7c3aed"; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = "#e2e8f0"; e.currentTarget.style.color = "#1e293b"; }}
          >
            <Ic n="user" s={13} c="currentColor" /> Login
          </button>
          <button
            onClick={onSignUpClick}
            style={{
              background: "#7c3aed",
              border: "none",
              borderRadius: isMobile ? 10 : 12,
              padding: isMobile ? "8px 14px" : "11px 22px",
              color: "#ffffff",
              fontWeight: 700,
              fontSize: isMobile ? 12 : 13,
              cursor: "pointer",
              display: "flex",
              alignItems: "center",
              gap: 6,
              boxShadow: "rgba(124, 58, 237, 0.25) 0 4px 12px",
              transition: "all 0.2s"
            }}
            onMouseEnter={e => { e.currentTarget.style.opacity = 0.95; e.currentTarget.style.transform = "translateY(-1px)"; }}
            onMouseLeave={e => { e.currentTarget.style.opacity = 1; e.currentTarget.style.transform = "none"; }}
          >
            <Ic n="users" s={13} c="#ffffff" /> Sign Up
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <section id="home" style={{
        background: "linear-gradient(135deg, #f5f3ff 0%, #ffffff 100%)",
        padding: isMobile ? "32px 16px" : "60px 40px",
        position: "relative",
        overflow: "hidden",
        borderBottom: "1px solid #f1f5f9"
      }}>
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1.1fr 1.2fr", gap: isMobile ? 24 : 40, maxWidth: 1300, margin: "0 auto", alignItems: "center" }}>
          
          {/* Left Text and Buttons */}
          <div style={{ zIndex: 2 }}>
            <h1 style={{
              fontSize: isMobile ? 30 : 48,
              fontWeight: 900,
              color: "#1e1b24",
              lineHeight: 1.15,
              margin: 0,
              letterSpacing: "-0.04em",
              fontFamily: "'Outfit', sans-serif"
            }}>
              Smart Routes.<br />
              <span style={{ color: "#7c3aed", background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)", WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent" }}>Better Journeys.</span>
            </h1>
            <p style={{
              color: "#64748b",
              fontSize: isMobile ? 13.5 : 16,
              lineHeight: 1.6,
              margin: isMobile ? "16px 0 20px 0" : "24px 0 32px 0",
              fontWeight: 500
            }}>
              Your all-in-one solution for navigating Bengaluru.<br />
              Find the best routes across bus, metro, cabs and more.
            </p>
            <div style={{ display: "flex", gap: isMobile ? 10 : 16, flexWrap: "wrap" }}>
              <button
                onClick={onSignUpClick}
                style={{
                  background: "#7c3aed",
                  border: "none",
                  color: "#ffffff",
                  borderRadius: 14,
                  padding: isMobile ? "12px 20px" : "16px 28px",
                  fontSize: isMobile ? 13 : 14,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  boxShadow: "rgba(124, 58, 237, 0.35) 0 10px 20px",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => { e.currentTarget.style.opacity = 0.95; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.opacity = 1; e.currentTarget.style.transform = "none"; }}
              >
                Explore Services <Ic n="grid" s={14} c="#ffffff" />
              </button>
              <button
                onClick={onLoginClick}
                style={{
                  background: "#ffffff",
                  border: "2px solid #7c3aed",
                  color: "#7c3aed",
                  borderRadius: 14,
                  padding: isMobile ? "12px 20px" : "14px 28px",
                  fontSize: isMobile ? 13 : 14,
                  fontWeight: 700,
                  cursor: "pointer",
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "rgba(124, 58, 237, 0.04)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#ffffff"; e.currentTarget.style.transform = "none"; }}
              >
                View All Routes <Ic n="route" s={14} c="#7c3aed" />
              </button>
            </div>
          </div>

          {/* Right Image Graphic & Overlay Card */}
          <div style={{ position: "relative", height: isMobile ? 220 : 420, display: "flex", alignItems: "center", justifyContent: "center" }}>
            {/* The Cityscape Hero Image */}
            <div style={{
              width: "100%",
              height: "100%",
              borderRadius: 24,
              overflow: "hidden",
              position: "relative",
              boxShadow: "0 20px 40px rgba(0,0,0,0.06)",
              border: "1px solid #ede9fe"
            }}>
              <img src={heroImg} alt="Bengaluru Cityscape" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
            </div>

            {/* Floating Info Card (Desktop only) */}
            {!isMobile && (
              <div style={{
                position: "absolute",
                right: -30,
                top: "50%",
                transform: "translateY(-50%)",
                background: "#ffffff",
                borderRadius: 20,
                width: 240,
                padding: "24px 20px",
                boxShadow: "0 20px 50px rgba(26,22,37,0.1), 0 1px 3px rgba(0,0,0,0.02)",
                border: "1px solid #ede9fe",
                display: "flex",
                flexDirection: "column",
                gap: 16,
                zIndex: 3
              }}>
                {[
                  { label: "Live Tracking", sub: "Real-time vehicle updates", icon: "gps", color: "#3b82f6", bg: "#eff6ff" },
                  { label: "Best Routes", sub: "Fastest & economical", icon: "route", color: "#8b5cf6", bg: "#f5f3ff" },
                  { label: "Multiple Modes", sub: "All transport in one place", icon: "grid", color: "#ec4899", bg: "#fdf2f8" },
                  { label: "AI Assistant", sub: "24/7 travel support", icon: "chat", color: "#10b981", bg: "#ecfdf5" },
                ].map(item => (
                  <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: item.bg, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                      <Ic n={item.icon} s={15} c={item.color} sw={2.2} />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, fontWeight: 800, color: "#1e293b" }}>{item.label}</div>
                      <div style={{ fontSize: 10, color: "#64748b", marginTop: 2, fontWeight: 500 }}>{item.sub}</div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Transit Services Section */}
      <section id="services" style={{ padding: isMobile ? "40px 16px" : "80px 40px", background: "#ffffff" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          
          <h2 style={{ fontSize: isMobile ? 20 : 24, fontWeight: 900, color: "#1e1b24", textAlign: "center", marginBottom: isMobile ? 24 : 40, fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}>
            Explore Transit Options
          </h2>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(5, 1fr)", gap: isMobile ? 12 : 20 }}>
            {services.map(s => (
              <div
                key={s.name}
                onClick={onLoginClick}
                style={{
                  background: "#ffffff",
                  border: "1px solid #f1f5f9",
                  borderRadius: 20,
                  padding: "24px 20px",
                  boxShadow: "rgba(0, 0, 0, 0.01) 0 10px 30px",
                  transition: "all 0.25s ease",
                  cursor: "pointer",
                  position: "relative",
                  display: "flex",
                  flexDirection: "column"
                }}
                onMouseEnter={e => {
                  e.currentTarget.style.transform = "translateY(-4px)";
                  e.currentTarget.style.borderColor = s.color + "40";
                  e.currentTarget.style.boxShadow = "rgba(0, 0, 0, 0.05) 0 15px 35px";
                }}
                onMouseLeave={e => {
                  e.currentTarget.style.transform = "none";
                  e.currentTarget.style.borderColor = "#f1f5f9";
                  e.currentTarget.style.boxShadow = "rgba(0, 0, 0, 0.01) 0 10px 30px";
                }}
              >
                <div style={{
                  width: 44,
                  height: 44,
                  borderRadius: 12,
                  background: s.bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  marginBottom: 16
                }}>
                  <Ic n={s.icon} s={20} c={s.color} sw={2.2} />
                </div>
                <div style={{ fontSize: 15, fontWeight: 800, color: "#1e1b24" }}>{s.name}</div>
                <div style={{ fontSize: 12, color: "#64748b", marginTop: 4, fontWeight: 500 }}>{s.desc}</div>
                
                <div style={{ marginTop: 24, fontSize: 13, fontWeight: 800, color: "#1e1b24" }}>
                  {s.price}
                  {s.note && <span style={{ fontSize: 10, color: "#64748b", fontWeight: 500, display: "block", marginTop: 2 }}>{s.note}</span>}
                </div>

                <div style={{
                  position: "absolute",
                  bottom: 20,
                  right: 20,
                  width: 24,
                  height: 24,
                  borderRadius: "50%",
                  background: "#f8fafc",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <Ic n="arrow" s={10} c={s.color} sw={2.5} />
                </div>
              </div>
            ))}
          </div>

          {/* Stats Bar Ribbon */}
          <div style={{
            marginTop: isMobile ? 32 : 60,
            background: "linear-gradient(135deg, rgba(124, 58, 237, 0.03) 0%, rgba(236, 72, 153, 0.03) 100%)",
            border: "1px solid rgba(124, 58, 237, 0.08)",
            borderRadius: 24,
            padding: isMobile ? "16px 14px" : "24px 40px",
            display: "flex",
            alignItems: "center",
            justifyContent: isMobile ? "center" : "space-between",
            flexWrap: "wrap",
            gap: isMobile ? 12 : 20
          }}>
            {stats.map(item => (
              <div key={item.label} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <Ic n={item.icon} s={15} c="#7c3aed" sw={2.2} />
                <span style={{ fontSize: isMobile ? 12 : 14, fontWeight: 500, color: "#475569" }}>
                  <strong style={{ fontSize: isMobile ? 13.5 : 16, fontWeight: 800, color: "#1e1b24", marginRight: 4 }}>{item.val}</strong> {item.label}
                </span>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* Why Choose Us Features Section */}
      <section id="features" style={{ padding: isMobile ? "40px 16px" : "80px 40px", background: "#f8fafc", borderTop: "1px solid #f1f5f9" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          
          <h2 style={{ fontSize: isMobile ? 20 : 24, fontWeight: 900, color: "#1e1b24", textAlign: "center", marginBottom: isMobile ? 24 : 40, fontFamily: "'Outfit', sans-serif", letterSpacing: "-0.02em" }}>
            Why Choose Us?
          </h2>

          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "repeat(2, 1fr)" : "repeat(5, 1fr)", gap: isMobile ? 12 : 20 }}>
            {whyChooseUs.map(f => (
              <div key={f.title} style={{
                background: "#ffffff",
                border: "1px solid #ede9fe",
                borderRadius: 20,
                padding: "24px 20px",
                boxShadow: "rgba(0,0,0,0.01) 0 10px 30px",
                display: "flex",
                flexDirection: "column",
                gap: 12
              }}>
                <div style={{
                  width: 40,
                  height: 40,
                  borderRadius: 12,
                  background: f.bg,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center"
                }}>
                  <Ic n={f.icon} s={18} c={f.color} sw={2.2} />
                </div>
                <div style={{ fontSize: 14, fontWeight: 800, color: "#1e1b24" }}>{f.title}</div>
                <div style={{ fontSize: 11, color: "#64748b", lineHeight: 1.5, fontWeight: 500 }}>{f.desc}</div>
              </div>
            ))}
          </div>

        </div>
      </section>

      {/* About Us & Move Bengaluru Forward Section */}
      <section id="about" style={{ padding: isMobile ? "40px 16px" : "80px 40px", background: "#ffffff", borderTop: "1px solid #f1f5f9" }}>
        <div style={{ maxWidth: 1200, margin: "0 auto", display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1.1fr 1fr", gap: isMobile ? 16 : 30 }}>
          
          {/* Card 1: About Us */}
          <div style={{
            background: "#ffffff",
            border: "1px solid #ede9fe",
            borderRadius: 24,
            padding: isMobile ? "22px 18px" : "36px",
            boxShadow: "0 10px 30px rgba(0,0,0,0.01)",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between"
          }}>
            <div>
              <h2 style={{ fontSize: isMobile ? 16 : 18, fontWeight: 800, color: "#1e1b24", margin: "0 0 12px 0" }}>About Us</h2>
              <p style={{ fontSize: isMobile ? 12 : 13, color: "#64748b", lineHeight: 1.6, fontWeight: 500, margin: 0 }}>
                Bengaluru Transport Navigator is an initiative to make public transportation simple, smart and accessible for everyone.
                Our mission is to connect Bengaluru, one journey at a time.
              </p>
            </div>
            <button
              onClick={onSignUpClick}
              style={{
                marginTop: isMobile ? 16 : 28,
                background: "none",
                border: "1.5px solid #7c3aed",
                borderRadius: 12,
                padding: "8px 16px",
                color: "#7c3aed",
                fontWeight: 700,
                fontSize: 12,
                cursor: "pointer",
                fontFamily: "inherit",
                alignSelf: "start",
                display: "flex",
                alignItems: "center",
                gap: 6,
                transition: "all 0.2s"
              }}
              onMouseEnter={e => { e.currentTarget.style.background = "rgba(124, 58, 237, 0.04)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "none"; }}
            >
              Learn More About Us <Ic n="arrow" s={12} c="#7c3aed" sw={2.5} />
            </button>
          </div>

          {/* Card 2: Move Bengaluru Forward */}
          <div style={{
            background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
            borderRadius: 24,
            padding: isMobile ? "22px 18px" : "36px",
            color: "#ffffff",
            position: "relative",
            overflow: "hidden",
            boxShadow: "rgba(124, 58, 237, 0.2) 0 10px 30px",
            minHeight: isMobile ? 130 : "auto"
          }}>
            <div style={{ maxWidth: isMobile ? "70%" : "60%", zIndex: 2, position: "relative" }}>
              <h2 style={{ fontSize: isMobile ? 16 : 18, fontWeight: 800, color: "#ffffff", margin: "0 0 8px 0" }}>Move Bengaluru Forward</h2>
              <p style={{ fontSize: isMobile ? 11.5 : 12, opacity: 0.9, lineHeight: 1.5, fontWeight: 500, margin: 0 }}>
                Smart choices. Better cities. Join us in making commutes efficient.
              </p>
            </div>
            {/* Landscape background clip */}
            <div style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: "50%",
              height: "70%",
              opacity: 0.8,
              pointerEvents: "none",
              overflow: "hidden",
              borderBottomRightRadius: 24
            }}>
              <img src={heroImg} alt="Bengaluru" style={{ width: "100%", height: "100%", objectFit: "contain", transform: "scale(1.3)", transformOrigin: "bottom right" }} />
            </div>
          </div>

        </div>
      </section>

      {/* Footer */}
      <footer id="footer" style={{
        background: "#0f172a",
        color: "#94a3b8",
        padding: "48px 40px 32px 40px",
        borderTop: "1px solid #1e293b",
        marginTop: "auto"
      }}>
        <div style={{ maxWidth: 1200, margin: "0 auto" }}>
          
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 24, paddingBottom: 28, borderBottom: "1px solid #1e293b" }}>
            
            {/* Logo */}
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <div style={{
                width: 38,
                height: 38,
                borderRadius: 10,
                background: "linear-gradient(135deg, #7c3aed, #ec4899)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center"
              }}>
                <Ic n="bus" s={18} c="white" sw={2.2} />
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14, color: "#ffffff", letterSpacing: "-0.01em", lineHeight: "1.2" }}>Bengaluru</div>
                <div style={{ fontSize: 10, color: "#94a3b8", fontWeight: 600 }}>Transport Navigator</div>
              </div>
            </div>

            {/* Links */}
            <div style={{ display: "flex", gap: 24 }}>
              {["Privacy Policy", "Terms of Use", "FAQs", "Help Center"].map(link => (
                <a key={link} href="#" onClick={e => e.preventDefault()} style={{ fontSize: 12, color: "#94a3b8", textDecoration: "none", fontWeight: 600, transition: "color 0.2s" }} onMouseEnter={e => { e.currentTarget.style.color = "#ffffff"; }} onMouseLeave={e => { e.currentTarget.style.color = "#94a3b8"; }}>
                  {link}
                </a>
              ))}
            </div>

            {/* Social Links */}
            <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
              <span style={{ fontSize: 12, fontWeight: 700, color: "#475569" }}>Follow Us</span>
              {["facebook", "twitter", "instagram", "youtube"].map(s => (
                <a key={s} href="#" onClick={e => e.preventDefault()} style={{
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "#1e293b",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "all 0.2s"
                }}
                onMouseEnter={e => { e.currentTarget.style.background = "#7c3aed"; e.currentTarget.style.transform = "translateY(-2px)"; }}
                onMouseLeave={e => { e.currentTarget.style.background = "#1e293b"; e.currentTarget.style.transform = "none"; }}
                >
                  <Ic n={s} s={13} c="#ffffff" sw={2.2} />
                </a>
              ))}
            </div>

          </div>

          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 24, fontSize: 11, color: "#475569", fontWeight: 600 }}>
            <span>© {new Date().getFullYear()} Bengaluru Transport Navigator. All rights reserved.</span>
            <span>Made with ❤️ for Bengaluru</span>
          </div>

        </div>
      </footer>

    </div>
  );
}

function AppContent() {
  const [token, setToken] = useState(localStorage.getItem("token") || "demo_token");
  const [user, setUser] = useState(localStorage.getItem("username") || "Demo User");
  const [showAuth, setShowAuth] = useState(false);
  const [authMode, setAuthMode] = useState("login");

  // Mobile responsiveness & drawer state
  const [isMobile, setIsMobile] = useState(() => typeof window !== "undefined" ? window.innerWidth < 1024 : false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth < 1024);
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // Ride Mode State
  const [showRideModeModal, setShowRideModeModal] = useState(false);
  const [rideModeInitialData, setRideModeInitialData] = useState(null);

  const handleOpenRideMode = (initialData = null) => {
    setRideModeInitialData(initialData);
    setShowRideModeModal(true);
  };

  const [page, setPage] = useState("dashboard");
  const [dashView, setDashView] = useState("home");
  const [showBicycleOffer, setShowBicycleOffer] = useState(false);
  const [bicycleOfferRoute, setBicycleOfferRoute] = useState(null);
  const [showWalkOffer, setShowWalkOffer] = useState(false);
  const [walkOfferRoute, setWalkOfferRoute] = useState(null);
  const [showTransitDelayOffer, setShowTransitDelayOffer] = useState(false);
  const [transitDelayOfferRoute, setTransitDelayOfferRoute] = useState(null);
  const [src, setSrc] = useState("");
  const [dst, setDst] = useState("");
  const [time, setTime] = useState("");
  const [passengers, setPassengers] = useState(1);
  const [isRealTime, setIsRealTime] = useState(true);
  const [mapStyle, setMapStyle] = useState(() => localStorage.getItem("map_style") || "dark");
  const [showFareCalc, setShowFareCalc] = useState(false);
  const [showStopsInfo, setShowStopsInfo] = useState(false);
  const [showWeatherModal, setShowWeatherModal] = useState(false);
  const [showFeaturesModal, setShowFeaturesModal] = useState(false);
  const [showLiveMapModal, setShowLiveMapModal] = useState(false);
  const [showFareGuideModal, setShowFareGuideModal] = useState(false);
  const [showSearchSavedRoutesModal, setShowSearchSavedRoutesModal] = useState(false);
  const [modeDetailPage, setModeDetailPage] = useState(null);

  const handleGoToPlan = () => {
    setPage("plan");
    setModeDetailPage(null);
    setShowRouteSearch(false);
    setShowTimetable(false);
    setShowAllBuses(false);
    setShowFareCalc(false);
    setShowStopsInfo(false);
    setShowWeatherModal(false);
    setShowFeaturesModal(false);
    setMobileSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };
  const [isNavigating, setIsNavigating] = useState(false);
  const [currentGpsCoords, setCurrentGpsCoords] = useState(null);
  const [gpsSpeed, setGpsSpeed] = useState(0);
  const [gpsHeading, setGpsHeading] = useState(0);
  const [gpsAccuracy, setGpsAccuracy] = useState(null);
  const [turnStepsBySeg, setTurnStepsBySeg] = useState({});
  const [activeTurnIdx, setActiveTurnIdx] = useState(0);
  const [distToNextTurnM, setDistToNextTurnM] = useState(null);
  const [activeStepIndex, setActiveStepIndex] = useState(0);
  const watchIdRef = useRef(null);
  const simTimerRef = useRef(null);
  const prevGpsRef = useRef(null);
  const gpsNavSessionRef = useRef({
    startedAtSource: false,
    startGps: null,
    verifiedStartGps: null,
    traveledKm: 0,
    srcCoords: null,
    dstCoords: null,
    completed: false,
  });
  const [gpsNavProgress, setGpsNavProgress] = useState({ startedAtSource: false, distToDstKm: null, completed: false });
  const [gpsCompletionBanner, setGpsCompletionBanner] = useState(null);

  const handleTurnStepsLoaded = useCallback((segIdx, steps) => {
    if (!steps || steps.length === 0) return;
    setTurnStepsBySeg((prev) => {
      if (prev[segIdx]?.length === steps.length) return prev;
      return { ...prev, [segIdx]: steps };
    });
  }, []);

  const handleStartNavigation = () => {
    setIsNavigating(true);
    setHubTab("live_nav");
    setActiveStepIndex(0);
    setActiveTurnIdx(0);
    setDistToNextTurnM(null);
    gpsNavSessionRef.current = {
      startedAtSource: false,
      startGps: null,
      verifiedStartGps: null,
      traveledKm: 0,
      srcCoords: null,
      dstCoords: null,
      completed: false,
    };
    setGpsNavProgress({ startedAtSource: false, distToDstKm: null, completed: false });
    setGpsCompletionBanner(null);

    // Resolve route origin and destination coordinates for real GPS verification
    const pSrc = parseMapPos(src);
    const pDst = parseMapPos(dst);
    if (pSrc && typeof pSrc === "object") gpsNavSessionRef.current.srcCoords = pSrc;
    if (pDst && typeof pDst === "object") gpsNavSessionRef.current.dstCoords = pDst;
    if (src && dst && (!gpsNavSessionRef.current.srcCoords || !gpsNavSessionRef.current.dstCoords)) {
      fetch(`${API_BASE}/api/stops/coords`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ stops: [src, dst] }),
      })
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          const mapC = d?.coordinates || {};
          if (mapC[src]) gpsNavSessionRef.current.srcCoords = { lat: mapC[src].lat, lng: mapC[src].lng };
          if (mapC[dst]) gpsNavSessionRef.current.dstCoords = { lat: mapC[dst].lat, lng: mapC[dst].lng };
        })
        .catch(() => {});
    }

    if (navigator.geolocation) {
      if (watchIdRef.current !== null) {
        navigator.geolocation.clearWatch(watchIdRef.current);
      }
      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const acc = pos.coords.accuracy;
          if (typeof acc === "number") setGpsAccuracy(acc);
          // Skip extreme low-accuracy outlier jumps once a prior lock exists
          if (acc && acc > 150 && prevGpsRef.current) return;

          const nowMs = pos.timestamp || Date.now();
          let lat = pos.coords.latitude;
          let lng = pos.coords.longitude;
          const prev = prevGpsRef.current;

          if (prev) {
            const dtSec = Math.max(0.5, (nowMs - prev.ts) / 1000);
            const rEarth = 6371000;
            const dLat = ((lat - prev.lat) * Math.PI) / 180;
            const dLng = ((lng - prev.lng) * Math.PI) / 180;
            const a = Math.sin(dLat / 2) ** 2 + Math.cos((prev.lat * Math.PI) / 180) * Math.cos((lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
            const distM = 2 * rEarth * Math.asin(Math.sqrt(a));
            if (distM >= 2 && distM < 500) {
              gpsNavSessionRef.current.traveledKm += distM / 1000;
            }
            if (pos.coords.speed != null) {
              setGpsSpeed(Math.round(pos.coords.speed * 3.6));
            } else if (dtSec >= 1 && distM >= 2 && distM < 500) {
              setGpsSpeed(Math.min(90, Math.round((distM / dtSec) * 3.6)));
            }
            // Gentle EMA smoothing against GPS jitter when moving
            if (distM < 80) {
              lat = prev.lat * 0.25 + lat * 0.75;
              lng = prev.lng * 0.25 + lng * 0.75;
            }
          } else if (pos.coords.speed != null) {
            setGpsSpeed(Math.round(pos.coords.speed * 3.6));
          }

          if (!gpsNavSessionRef.current.startGps) {
            gpsNavSessionRef.current.startGps = { lat, lng };
          }
          prevGpsRef.current = { lat, lng, ts: nowMs };
          setCurrentGpsCoords({ lat, lng });
          if (pos.coords.heading !== null && pos.coords.heading !== undefined) {
            setGpsHeading(pos.coords.heading);
          }
        },
        (err) => console.warn("GPS tracking warning:", err),
        { enableHighAccuracy: true, maximumAge: 1000, timeout: 8000 }
      );
    }
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStopNavigation = () => {
    setIsNavigating(false);
    setHubTab("guide");
    if (watchIdRef.current !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (simTimerRef.current) {
      clearInterval(simTimerRef.current);
      simTimerRef.current = null;
    }
  };
  const [pref, setPref] = useState("cost");
  const [results, setResults] = useState(null);
  const [journeyMeta, setJourneyMeta] = useState(null);
  const [trafficMeta, setTrafficMeta] = useState(null);
  const [weatherMeta, setWeatherMeta] = useState(null);
  const [garageOpen, setGarageOpen] = useState(false);
  const [gloveboxOpen, setGloveboxOpen] = useState(false);
  const [recommendations, setRecommendations] = useState([]);
  const [selected, setSelected] = useState(null);
  const [selectedCabVehicle, setSelectedCabVehicle] = useState(null);
  const [selectedMultimodalOption, setSelectedMultimodalOption] = useState(null);
  const [view, setView] = useState("cards");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [stops, setStops] = useState({ all: [], bmtc: [], metro: [] });
  const [showAllBuses, setShowAllBuses] = useState(false);
  const [liveBusData, setLiveBusData] = useState(null);
  const [showLiveBusesOnMap, setShowLiveBusesOnMap] = useState(true);
  const [showRouteSearch, setShowRouteSearch] = useState(false);
  const [showTimetable, setShowTimetable] = useState(false);
  const [mapView, setMapView] = useState("gmap"); // "gmap" | "linear"
  const [hubTab, setHubTab] = useState("guide"); // "guide" | "live_nav" | "bus_tracking" | "walking"
  const [partnerInsights, setPartnerInsights] = useState([]);
  const [dismissedInsightIds, setDismissedInsightIds] = useState([]);
  const [showSmartSuggestionsModal, setShowSmartSuggestionsModal] = useState(false);
  const [calendarData, setCalendarData] = useState(null);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [dismissedReminderIds, setDismissedReminderIds] = useState([]);
  const [bootBuffering, setBootBuffering] = useState(true);
  const [activeSegmentIndex, setActiveSegmentIndex] = useState(null);

  const activePopupInsights = useMemo(
    () => (partnerInsights || []).filter((item) => !dismissedInsightIds.includes(item.id)),
    [partnerInsights, dismissedInsightIds]
  );

  useEffect(() => {
    const t = setTimeout(() => setBootBuffering(false), 1800);
    return () => clearTimeout(t);
  }, []);

  // Saved vehicles logic
  const [userVehicles, setUserVehicles] = useState([]);
  const [selectedVehicle, setSelectedVehicle] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState("");

  const [mapsLoaded, setMapsLoaded] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [themeMode, setThemeMode] = useState(() => localStorage.getItem("theme_mode") || "light");
  currentTheme = themeMode;
  const [useOsm, setUseOsm] = useState(() => {
    if (localStorage.getItem("force_osm") === "true") return true;
    if (localStorage.getItem("force_osm") === "false") return false;
    return false; // Default to Google Maps; fall back to OSM only if key is missing/invalid
  });

  useEffect(() => {
    // One-time cleanup: if a valid VITE key is available but force_osm was stuck as "true", clear it
    const viteKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY;
    if (viteKey && viteKey !== "YOUR_GOOGLE_MAPS_API_KEY" && localStorage.getItem("force_osm") === "true") {
      localStorage.removeItem("force_osm");
    }

    const initGmaps = (key) => {
      window.gm_authFailure = () => {
        console.warn("Google Maps authentication failed globally. Falling back to OpenStreetMap.");
        window._osmActive = true;
        window.dispatchEvent(new Event("osm_fallback"));
      };

      if (window.google) { setMapsLoaded(true); return; }
      if (document.getElementById("gmaps-script")) {
        const s = document.getElementById("gmaps-script");
        const handleLoad = () => setMapsLoaded(true);
        s.addEventListener("load", handleLoad);
        return () => s.removeEventListener("load", handleLoad);
      }
      if (!key || key === "YOUR_GOOGLE_MAPS_API_KEY") {
        console.warn("No Google Maps API Key provided globally. Falling back to OpenStreetMap.");
        window._osmActive = true;
        window.dispatchEvent(new Event("osm_fallback"));
        return;
      }
      const s = document.createElement("script");
      s.id = "gmaps-script";
      s.src = `https://maps.googleapis.com/maps/api/js?key=${key}&libraries=places`;
      s.async = true;
      s.onload = () => setMapsLoaded(true);
      s.onerror = () => {
        console.warn("Google Maps script load failed. Falling back to OpenStreetMap.");
        window._osmActive = true;
        window.dispatchEvent(new Event("osm_fallback"));
      };
      document.head.appendChild(s);
    };

    const handleFallback = () => {
      setUseOsm(true);
    };
    window.addEventListener("osm_fallback", handleFallback);

    fetch(`${API_BASE}/api/config`)
      .then(r => r.json())
      .then(data => {
        if (data.google_maps_api_key) {
          window._backendGmapsKey = data.google_maps_api_key;
        }
        const key = getGoogleMapsKey();
        if (key && key !== "YOUR_GOOGLE_MAPS_API_KEY" && localStorage.getItem("force_osm") !== "true") {
          setUseOsm(false);
          initGmaps(key);
        } else {
          setUseOsm(true);
        }
      })
      .catch(err => {
        console.warn("Could not fetch API config:", err);
        const key = getGoogleMapsKey();
        if (key && key !== "YOUR_GOOGLE_MAPS_API_KEY" && localStorage.getItem("force_osm") !== "true") {
          setUseOsm(false);
          initGmaps(key);
        } else {
          setUseOsm(true);
        }
      });

    return () => window.removeEventListener("osm_fallback", handleFallback);
  }, []);

  // Reset active segment navigation index when selected plan or vehicle changes
  useEffect(() => {
    setActiveSegmentIndex(null);
  }, [selected, selectedCabVehicle, selectedMultimodalOption]);

  useEffect(() => {
    apiStops().then(setStops);
  }, []);

  useEffect(() => {
    if (token) {
      apiGetVehicles(token).then(vehs => {
        setUserVehicles(vehs);
        if (vehs && vehs.length > 0) {
          const firstVehVal = `custom: ${vehs[0].name} | ${vehs[0].fuel_type} | ${vehs[0].efficiency}`;
          setSelectedVehicle(firstVehVal);
        }
      }).catch(e => {
        console.error(e);
        if (e.message === "Unauthorized") onLogout();
      });
    } else {
      setUserVehicles([]);
      setSelectedVehicle("");
    }
  }, [token, page]);

  const nowTime = () => {
    const n = new Date();
    return `${String(n.getHours()).padStart(2, "0")}:${String(n.getMinutes()).padStart(2, "0")}`;
  };

  const triggerSearch = async (source, destination, customTime = null, prefOverride = null, passengersOverride = null) => {
    if (!source.trim() || !destination.trim()) return;
    setSrc(source);
    setDst(destination);
    if (customTime) {
      setTime(customTime);
      setIsRealTime(false);
    } else if (time === "") {
      setIsRealTime(true);
    }
    const activePax = Math.max(1, Number(passengersOverride != null ? passengersOverride : passengers) || 1);
    setLoading(true); setError(null); setShowAllBuses(false); setModeDetailPage(null); setTurnStepsBySeg({}); setActiveTurnIdx(0); setDistToNextTurnM(null);
    try {
      const res = await apiCompare(source, destination, customTime || time || nowTime(), prefOverride || pref, selectedVehicle, activePax);
      const nextResults = { ...(res.results || {}) };

      const walkDist = nextResults?.walk?.available ? Number(nextResults.walk.distance || 0) : null;
      const roadDist = walkDist != null ? walkDist : (nextResults?.car?.distance || nextResults?.cab?.distance || nextResults?.bmtc?.distance || 0);

      // Always ensure direct walk card appears in results alongside the walk popup when distance is walkable (<= 1.5 km)
      if (roadDist > 0 && roadDist <= 1.5 && !nextResults.walk?.available) {
        const wTime = Math.max(2, Math.round(roadDist * 12.5));
        nextResults.walk = {
          available: true,
          mode: "walk",
          time: wTime,
          cost: 0,
          transfers: 0,
          distance: Number(roadDist.toFixed(2)),
          departure: customTime || time || nowTime(),
          arrival: customTime || time || nowTime(),
          waiting_time: 0,
          walkable_direct: true,
          passengers: activePax,
          recommended: (prefOverride || pref) === "cost",
          tag: "Walkable & Free",
          segments: [{
            route: "Walk Direct",
            type: "walk",
            from: source,
            to: destination,
            duration: wTime,
            fare: 0,
            distance: Number(roadDist.toFixed(2)),
            stops: [source, destination],
          }],
          guide: [{
            step: 1,
            icon: "walk",
            text: `Walk directly from ${formatPlaceName(source, "Origin")} to ${formatPlaceName(destination, "Destination")} (${roadDist.toFixed(2)} km)`,
            duration: `${wTime} min`,
            detail: "₹0 · Door-to-door direct walk",
          }],
        };
      }

      setResults(nextResults);
      setLiveBusData(nextResults?.bmtc?.live_tracking || null);
      setRecommendations(res.recommendations || []);
      setPartnerInsights(res.partner_insights || []);
      setDismissedInsightIds([]);
      setJourneyMeta(res.journey || null);
      setTrafficMeta(res.traffic || null);
      setWeatherMeta(res.weather || null);

      const topMode = (res.recommendations && res.recommendations.length > 0)
        ? res.recommendations[0].mode
        : (nextResults.walk?.available ? "walk" : Object.keys(nextResults)[0] || "bmtc");
      setSelected(topMode);

      setSelectedCabVehicle(nextResults?.cab?.all_estimates?.[0] || null);
      setSelectedMultimodalOption(nextResults?.multimodal?.all_options?.[0] || null);
      setView("cards");
      setPage("results");

      const hasDirectOption = Object.values(nextResults || {}).some(opt => opt && opt.available && opt.transfers === 0);
      const busWait = nextResults?.bmtc?.waiting_time || 0;
      const metroWait = nextResults?.metro?.available ? 5 : 0;
      const isWaitLong = busWait >= 8 || metroWait >= 8 || !nextResults?.bmtc?.available;

      if (roadDist > 0 && roadDist <= 1.5) {
        setWalkOfferRoute({ source, destination, distance: Number(roadDist.toFixed(2)) });
        setShowWalkOffer(true);
      } else if (roadDist > 1.5 && roadDist <= 3.0 && isWaitLong) {
        setTransitDelayOfferRoute({ source, destination, distance: roadDist, waitTime: Math.max(busWait, metroWait) });
        setShowTransitDelayOffer(true);
      } else if (roadDist > 3.0 && roadDist <= 5.0 && hasDirectOption) {
        setBicycleOfferRoute({
          source,
          destination,
          distance: roadDist
        });
        setShowBicycleOffer(true);
      }

      if (token) {
        apiSaveJourney(token, {
          from_stop: source,
          to_stop: destination,
          mode: "search",
          cost: 0,
          duration: 0,
          distance: 0.0,
          date: getLocalIsoDate(),
          is_saved: false,
          custom_name: null
        }).then(() => refreshCalendar?.()).catch(console.error);
      }
    } catch (e) {
      setError(`Backend unreachable: ${e.message}. Run: uvicorn backend.main:app --reload --port 8000`);
    } finally { setLoading(false); }
  };

  const search = () => triggerSearch(src, dst);

  const handleApplyPartnerInsight = (insight) => {
    if (!insight) return;
    const mode = insight.action_mode || insight.mode;
    if (mode === "multimodal" && insight.metrics?.combo_type) {
      const match = (results?.multimodal?.all_options || []).find(
        (o) => o.combination_type === insight.metrics.combo_type
      );
      if (match) setSelectedMultimodalOption(match);
    } else if (mode === "cab" && insight.metrics?.provider) {
      const match = (results?.cab?.all_estimates || []).find(
        (c) => String(c.provider || "").toLowerCase() === String(insight.metrics.provider).toLowerCase()
      );
      if (match) setSelectedCabVehicle(match);
    }
    if (mode) {
      setSelected(mode);
      if (mode === "bmtc") setHubTab("bus_tracking");
      else setHubTab("guide");
    }
  };

  const handleSelectBus = (busNo, busData) => {
    setResults(prev => {
      if (!prev) return prev;
      const bmtcObj = prev.bmtc || {};
      const isTransfer = Array.isArray(busData?.segment_details) && busData.segment_details.length > 0;
      const xferRouteStr = isTransfer ? busData.buses.join(" ➔ ") : busNo;
      const xferSegments = isTransfer
        ? busData.segment_details.map((s) => ({
            route: s.route,
            type: "bmtc",
            from: s.from,
            to: s.to,
            duration: s.duration,
            departure: s.departure,
            arrival: s.arrival,
            fare: s.fare,
            stops: s.stops || [],
          }))
        : undefined;
      const updatedBmtc = {
        ...bmtcObj,
        bus_number: xferRouteStr,
        route: xferRouteStr,
        ...(isTransfer ? { transfers: busData.transfers || 1, segments: xferSegments, frequency: `Transfer via ${busData.segment_details[0].to}` } : {}),
        ...(busData?.fare !== undefined ? { cost: busData.fare } : (busData?.total_fare !== undefined ? { cost: busData.total_fare } : {})),
        ...(busData?.duration ? { time: busData.duration } : (busData?.total_time ? { time: busData.total_time } : {})),
        ...(busData?.stops ? { stops: busData.stops } : {}),
      };
      return { ...prev, bmtc: updatedBmtc };
    });
    setSelected("bmtc");
    setModeDetailPage("bmtc");
    setHubTab("bus_tracking");
    setShowAllBuses(false);
    setPage("results");
    window.scrollTo({ top: 0, behavior: "smooth" });

    // Fetch live telemetry immediately for newly selected bus route
    const busSeg = results?.bmtc?.segments?.find(s => s.type === "bmtc");
    apiLiveBusRoute(busNo, {
      boardStop: busSeg?.from || src,
      alightStop: busSeg?.to || dst,
    }).then((liveRes) => {
      if (!liveRes) return;
      setLiveBusData((prev) => ({
        ...(prev || {}),
        feed_age_sec: liveRes.feed_age_sec ?? prev?.feed_age_sec,
        nearest_approaching_bus: liveRes.recommended_bus || prev?.nearest_approaching_bus || null,
        live_buses: liveRes.buses || prev?.live_buses || [],
        best_live_route: busNo,
      }));
    });
  };

  // Auto-refresh live BMTC bus radar every 15s while viewing results
  const activeBmtcRoute = results?.bmtc?.route;
  const activeBmtcBoard = results?.bmtc?.segments?.find(s => s.type === "bmtc")?.from || src;
  const activeBmtcAlight = results?.bmtc?.segments?.find(s => s.type === "bmtc")?.to || dst;
  useEffect(() => {
    if (page !== "results" || !results?.bmtc?.available || !activeBmtcRoute) return;
    let cancelled = false;

    const pollLive = async () => {
      const liveRes = await apiLiveBusRoute(activeBmtcRoute, {
        boardStop: activeBmtcBoard,
        alightStop: activeBmtcAlight,
      });
      if (cancelled || !liveRes) return;
      setLiveBusData((prev) => {
        const mergedByRoute = { ...(prev?.by_route || {}) };
        if (liveRes.recommended_bus && liveRes.recommended_bus.direction_status === "approaching") {
          mergedByRoute[activeBmtcRoute] = {
            active_count: liveRes.active_count,
            approaching_count: liveRes.approaching_count,
            eta_minutes: liveRes.recommended_bus.eta_minutes,
            vehicle_label: liveRes.recommended_bus.vehicle_label,
            current_stop_name: liveRes.recommended_bus.current_stop_name,
            stops_away: liveRes.recommended_bus.stops_away,
            eta_source: liveRes.recommended_bus.eta_source,
            direction_status: liveRes.recommended_bus.direction_status,
          };
        }
        return {
          ...(prev || {}),
          status: liveRes.status,
          source: liveRes.source,
          feed_age_sec: liveRes.feed_age_sec,
          nearest_approaching_bus: liveRes.recommended_bus || prev?.nearest_approaching_bus || null,
          live_buses: (liveRes.buses && liveRes.buses.length > 0) ? liveRes.buses : (prev?.live_buses || []),
          by_route: mergedByRoute,
        };
      });
    };

    const timerId = setInterval(pollLive, 8000);
    return () => {
      cancelled = true;
      clearInterval(timerId);
    };
  }, [page, results?.bmtc?.available, activeBmtcRoute, activeBmtcBoard, activeBmtcAlight]);

  const handleSaveJourney = async () => {
    if (!token || !selectedData) return;
    const nameInput = prompt("Enter an optional name for this saved route (e.g., Office, Home, College):");
    if (nameInput === null) return; // User clicked Cancel
    const customName = nameInput.trim();

    setSaving(true);
    setSaveSuccessMsg("");
    try {
      await apiSaveJourney(token, {
        from_stop: src,
        to_stop: dst,
        mode: selected,
        cost: selectedData.cost,
        duration: selectedData.time,
        distance: selectedData.distance,
        date: getLocalIsoDate(),
        is_saved: true,
        custom_name: customName || null
      });
      refreshCalendar();
      setSaveSuccessMsg("Journey saved!");
      setTimeout(() => setSaveSuccessMsg(""), 3000);
    } catch (err) {
      alert("Failed to save: " + err.message);
    } finally {
      setSaving(false);
    }
  };

  const refreshVehicles = useCallback(async () => {
    if (token) {
      try {
        const vehs = await apiGetVehicles(token);
        setUserVehicles(vehs);
      } catch (e) {
        console.error("Error refreshing vehicles:", e);
      }
    }
  }, [token]);

  const refreshCalendar = useCallback(async () => {
    if (!token) return;
    setCalendarLoading(true);
    try {
      const data = await apiGetCalendar(token);
      setCalendarData(data);
    } catch (e) {
      console.warn("Calendar fetch failed:", e);
    } finally {
      setCalendarLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (token) {
      refreshCalendar();
    }
  }, [token, refreshCalendar]);

  const refreshSearchResults = useCallback(async () => {
    if (page !== "results" || !src || !dst || !isRealTime) return;
    try {
      const currentTime = nowTime();
      setTime(currentTime);
      const res = await apiCompare(src, dst, currentTime, pref, selectedVehicle, passengers);
      if (res && res.results) {
        setResults(res.results);
        setRecommendations(res.recommendations || []);
        setJourneyMeta(res.journey || null);
        setTrafficMeta(res.traffic || null);
        setWeatherMeta(res.weather || null);

        if (res.results?.cab?.all_estimates) {
          const prevCabName = selectedCabVehicle?.provider || selectedCabVehicle?.name;
          const matchingCab = res.results.cab.all_estimates.find(c => (c.provider || c.name) === prevCabName);
          setSelectedCabVehicle(matchingCab || res.results.cab.all_estimates[0] || null);
        } else {
          setSelectedCabVehicle(null);
        }

        if (res.results?.multimodal?.all_options) {
          const prevSummary = selectedMultimodalOption?.route_summary;
          const matchingMulti = res.results.multimodal.all_options.find(m => m.route_summary === prevSummary);
          setSelectedMultimodalOption(matchingMulti || res.results.multimodal.all_options[0] || null);
        } else {
          setSelectedMultimodalOption(null);
        }
      }
    } catch (e) {
      console.warn("Auto-refresh failed:", e);
    }
  }, [page, src, dst, isRealTime, pref, selectedVehicle, selectedCabVehicle, selectedMultimodalOption]);

  useEffect(() => {
    if (page !== "results" || !isRealTime) return;

    const interval = setInterval(() => {
      setTime(nowTime());
      refreshSearchResults();
    }, 10000);

    return () => clearInterval(interval);
  }, [page, isRealTime, refreshSearchResults]);

  const handleAcceptWalkOffer = () => {
    setShowWalkOffer(false);
    if (!walkOfferRoute) return;
    const { source, destination, distance } = walkOfferRoute;
    const distNum = Number(distance || 0.5);
    const walkTime = Math.max(2, Math.round(distNum * 12.5));

    if (!results?.walk?.available) {
      const syntheticWalk = {
        available: true,
        mode: "walk",
        cost: 0,
        time: walkTime,
        distance: distNum,
        transfers: 0,
        walkable_direct: true,
        segments: [{
          route: "Walk Direct",
          type: "walk",
          from: source,
          to: destination,
          stops: [source, destination],
          duration: walkTime,
          fare: 0,
          distance: distNum,
        }],
        guide: [{
          step: 1,
          icon: "walk",
          text: `Walk directly from ${formatPlaceName(source, "Origin")} to ${formatPlaceName(destination, "Destination")}`,
          duration: `${walkTime} min`,
        }],
      };
      setResults((prev) => ({ ...(prev || {}), walk: syntheticWalk }));
    }
    setSelected("walk");
    setModeDetailPage("walk");
    setHubTab("walking");
  };

  const handleAcceptTransitDelayOffer = (choice) => {
    setShowTransitDelayOffer(false);
    if (!transitDelayOfferRoute) return;

    if (choice === "cab") {
      setSelected("cab");
      return;
    }

    // Otherwise, choice is "walk"
    const { source, destination, distance } = transitDelayOfferRoute;
    const walkTime = Math.round(distance * 12.5); // 12.5 min/km

    const updatedResults = {
      ...results,
      walk: {
        available: true,
        mode: "walk",
        cost: 0,
        time: walkTime,
        distance: distance,
        transfers: 0,
        segments: [{
          route: "Walk Path",
          type: "walk",
          from: source,
          to: destination,
          stops: [source, destination],
          duration: walkTime,
          fare: 0
        }],
        guide: [
          { step: 1, icon: "walk", text: `Start walking from ${source}`, duration: "" },
          { step: 2, icon: "compass", text: `Walk along paths to ${destination}`, duration: `${walkTime} min` },
          { step: 3, icon: "mappin", text: `Arrive at ${destination}`, duration: "" }
        ]
      }
    };

    setResults(updatedResults);

    const walkRec = {
      mode: "walk",
      score: 92.0,
      rank: 1,
      details: {
        cost_score: 100,
        time_score: 75,
        comfort_score: 70,
        eco_score: 100,
        weather_score: 65,
        traffic_score: 100
      },
      explanation: "Walking avoids waiting long times for delayed transit buses/metro.",
      emissions: 0.0
    };

    setRecommendations([walkRec, ...recommendations]);
    setSelected("walk");
  };

  const onLoginSuccess = (username, userToken) => {
    localStorage.setItem("username", username);
    localStorage.setItem("token", userToken);
    setUser(username);
    setToken(userToken);
    setPage("dashboard");
    setShowAuth(false);
  };

  const onLogout = () => {
    localStorage.removeItem("username");
    localStorage.removeItem("token");
    setUser(null);
    setToken(null);
    setResults(null);
    setRecommendations([]);
    setPage("dashboard");
    setShowAuth(false);
  };

  const selectedData = (() => {
    if (!results || !selected) return null;
    if (selected === "cab" && selectedCabVehicle) {
      return {
        ...results.cab,
        ...selectedCabVehicle,
        segments: selectedCabVehicle.segments,
        guide: selectedCabVehicle.guide,
        cost: selectedCabVehicle.cost,
        time: selectedCabVehicle.time,
        distance: selectedCabVehicle.distance,
      };
    }
    if (selected === "multimodal" && selectedMultimodalOption) {
      return {
        ...results.multimodal,
        ...selectedMultimodalOption,
        segments: selectedMultimodalOption.segments,
        guide: selectedMultimodalOption.guide,
        cost: selectedMultimodalOption.cost,
        time: selectedMultimodalOption.time,
        distance: selectedMultimodalOption.distance,
      };
    }
    return results[selected];
  })();

  // Real-time distance-to-next-turn calculation & automatic turn step advance
  useEffect(() => {
    if (!isNavigating || !currentGpsCoords) return;
    const segIdx = activeSegmentIndex != null && typeof activeSegmentIndex === "number" ? activeSegmentIndex : Math.min(activeStepIndex || 0, Math.max(0, (selectedData?.segments?.length || 1) - 1));
    const steps = turnStepsBySeg?.[segIdx];
    if (!steps || steps.length === 0) return;
    const cur = steps[Math.min(activeTurnIdx, steps.length - 1)];
    if (!cur || cur.endLat == null || cur.endLng == null) return;
    const r = 6371000;
    const dLat = ((cur.endLat - currentGpsCoords.lat) * Math.PI) / 180;
    const dLng = ((cur.endLng - currentGpsCoords.lng) * Math.PI) / 180;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos((currentGpsCoords.lat * Math.PI) / 180) * Math.cos((cur.endLat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
    const distM = Math.round(2 * r * Math.asin(Math.sqrt(a)));
    setDistToNextTurnM(distM);
    if (distM <= 28 && activeTurnIdx < steps.length - 1) {
      setActiveTurnIdx((idx) => Math.min(steps.length - 1, idx + 1));
    }
  }, [isNavigating, currentGpsCoords, activeSegmentIndex, activeStepIndex, turnStepsBySeg, activeTurnIdx, selectedData]);

  // Real GPS Source -> Destination progression verification & auto-completion
  useEffect(() => {
    if (!isNavigating || !currentGpsCoords) return;
    const sess = gpsNavSessionRef.current;
    if (!sess.srcCoords || !sess.dstCoords) return;

    const distFromSrc = haversineKm(currentGpsCoords.lat, currentGpsCoords.lng, sess.srcCoords.lat, sess.srcCoords.lng);
    if (!sess.startedAtSource && distFromSrc <= 0.65) {
      sess.startedAtSource = true;
      sess.verifiedStartGps = { lat: currentGpsCoords.lat, lng: currentGpsCoords.lng };
    }

    const distToDst = haversineKm(currentGpsCoords.lat, currentGpsCoords.lng, sess.dstCoords.lat, sess.dstCoords.lng);
    setGpsNavProgress({
      startedAtSource: sess.startedAtSource,
      distToDstKm: Number(distToDst.toFixed(2)),
      completed: sess.completed,
    });

    if (sess.startedAtSource && !sess.completed && distToDst <= 0.35 && sess.verifiedStartGps) {
      const routeSpan = haversineKm(sess.srcCoords.lat, sess.srcCoords.lng, sess.dstCoords.lat, sess.dstCoords.lng);
      const disp = haversineKm(sess.verifiedStartGps.lat, sess.verifiedStartGps.lng, currentGpsCoords.lat, currentGpsCoords.lng);
      if (routeSpan > 0.12 && Math.max(disp, sess.traveledKm) < 0.05) return;

      sess.completed = true;
      setGpsNavProgress({ startedAtSource: true, distToDstKm: Number(distToDst.toFixed(2)), completed: true });
      const activeMode = selected || "bmtc";
      const tripCost = Number(selectedData?.cost || 0);
      const tripMins = Number(selectedData?.time || 0);
      const tripDist = Number(selectedData?.distance || routeSpan || 0);

      if (token) {
        apiCompleteJourneyGps(token, {
          from_stop: src,
          to_stop: dst,
          mode: activeMode,
          cost: tripCost,
          duration: tripMins,
          distance: tripDist,
          date: getLocalIsoDate(),
          src_lat: sess.srcCoords.lat,
          src_lng: sess.srcCoords.lng,
          dst_lat: sess.dstCoords.lat,
          dst_lng: sess.dstCoords.lng,
          gps_start_lat: sess.verifiedStartGps.lat,
          gps_start_lng: sess.verifiedStartGps.lng,
          gps_end_lat: currentGpsCoords.lat,
          gps_end_lng: currentGpsCoords.lng,
          gps_traveled_km: Number(sess.traveledKm.toFixed(3)),
        })
          .then(() => {
            refreshCalendar?.();
            setGpsCompletionBanner({
              mode: activeMode,
              cost: tripCost,
              from: formatPlaceName(src, "Origin"),
              to: formatPlaceName(dst, "Destination"),
            });
          })
          .catch((err) => console.warn("GPS journey completion check:", err.message));
      }
    }
  }, [isNavigating, currentGpsCoords, token, selected, selectedData, src, dst]);

  const prefs = [
    { k: "cost", e: "💰", l: "Cheapest" },
    { k: "time", e: "⚡", l: "Fastest" },
    { k: "convenience", e: "🎯", l: "Comfortable" },
  ];

  if (!token) {
    if (showAuth) {
      return (
        <>
          <JourneyLoadingOverlay
            visible={bootBuffering}
            title="Launching BengaluruGo Transit"
            subtitle="Loading live BMTC & Namma Metro network…"
          />
          <AuthScreen
            onLoginSuccess={onLoginSuccess}
            onBackToHome={() => setShowAuth(false)}
            initialMode={authMode}
            isMobile={isMobile}
          />
        </>
      );
    }
    return (
      <>
        <JourneyLoadingOverlay
          visible={bootBuffering}
          title="Launching BengaluruGo Transit"
          subtitle="Loading live BMTC & Namma Metro network…"
        />
        <LandingPage
          onLoginClick={() => { setAuthMode("login"); setShowAuth(true); }}
          onSignUpClick={() => { setAuthMode("signup"); setShowAuth(true); }}
          isMobile={isMobile}
        />
      </>
    );
  }

  return (
    <div style={{ minHeight: "100vh", background: C.bg, fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif", color: C.text, display: "flex" }}>
      <JourneyLoadingOverlay
        visible={bootBuffering || loading}
        title={loading ? "Planning Your Smart Journey" : "Refreshing BengaluruGo Hub"}
        subtitle={loading && src && dst ? `${formatPlaceName(src, "Current Origin")} → ${formatPlaceName(dst, "Destination")}` : ""}
      />
      {/* Mobile Drawer Backdrop */}
      {isMobile && mobileSidebarOpen && (
        <div 
          onClick={() => setMobileSidebarOpen(false)} 
          style={{ 
            position: "fixed", 
            inset: 0, 
            background: "rgba(0,0,0,0.65)", 
            backdropFilter: "blur(4px)", 
            zIndex: 998,
            transition: "opacity 0.25s ease" 
          }} 
        />
      )}

      {/* SIDEBAR */}
      <aside style={{
        width: 272,
        background: "linear-gradient(180deg, #0b0f19 0%, #111629 100%)",
        borderRight: "1px solid rgba(255, 255, 255, 0.08)",
        display: "flex",
        flexDirection: "column",
        position: "fixed",
        top: 0,
        bottom: 0,
        left: 0,
        zIndex: isMobile ? 999 : 100,
        transform: isMobile ? (mobileSidebarOpen ? "translateX(0)" : "translateX(-100%)") : "none",
        transition: "transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)",
        boxShadow: "4px 0 28px rgba(0, 0, 0, 0.24)"
      }}>
        {/* Brand/Logo */}
        <div style={{ padding: "22px 20px 18px 22px", borderBottom: "1px solid rgba(255,255,255,0.06)", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <div style={{
              width: 40,
              height: 40,
              borderRadius: 12,
              background: "linear-gradient(135deg, #6366f1 0%, #8b5cf6 55%, #f97316 100%)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              boxShadow: "0 6px 18px rgba(99, 102, 241, 0.35)"
            }}>
              <Ic n="bus" s={19} c="white" sw={2.2} />
            </div>
            <div>
              <div style={{ fontWeight: 900, fontSize: 16.5, color: "#f8fafc", letterSpacing: "-0.025em", lineHeight: "1.15" }}>BengaluruGo</div>
              <div style={{ fontSize: 10.5, color: "#94a3b8", fontWeight: 600, marginTop: 2 }}>Urban Mobility Platform</div>
            </div>
          </div>
          {isMobile && (
            <button
              onClick={() => setMobileSidebarOpen(false)}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "none",
                borderRadius: 10,
                width: 34,
                height: 34,
                color: "#ffffff",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                fontSize: 16,
                fontWeight: "bold",
                fontFamily: "inherit"
              }}
              aria-label="Close sidebar"
            >
              ✕
            </button>
          )}
        </div>

        {/* Sidebar Nav Categories */}
        <div style={{ flex: 1, overflowY: "auto", padding: "0 12px 20px", display: "flex", flexDirection: "column", gap: 16, scrollbarWidth: "none" }}>
          
          {/* MAIN */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#534f6d", textTransform: "uppercase", letterSpacing: "0.08em", padding: "10px 16px 6px" }}>Main</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                { id: "dashboard", icon: "home", label: "Home" },
                { id: "plan", icon: "mappin", label: "Plan Journey" },
                { id: "calendar", icon: "calendar", label: "Ride Calendar" },
                { id: "search_routes", icon: "route", label: "Search Routes" },
                { id: "timetable", icon: "clock", label: "Timetable" }
              ].map(n => {
                const isActive = (n.id === "dashboard" && page === "dashboard") || (n.id === "plan" && page === "plan");
                const isCalendarActive = n.id === "calendar" && page === "calendar";
                const isRouteSearchActive = n.id === "search_routes" && page === "route_lookup";
                const isTimetableActive = n.id === "timetable" && page === "timetable";
                const isItemActive = isActive || isCalendarActive || isRouteSearchActive || isTimetableActive;

                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (isMobile) setMobileSidebarOpen(false);
                      if (n.id === "dashboard") { setPage("dashboard"); setDashView("home"); }
                      else if (n.id === "plan") { handleGoToPlan(); }
                      else if (n.id === "calendar") { refreshCalendar(); setPage("calendar"); window.scrollTo({ top: 0, behavior: "smooth" }); }
                      else if (n.id === "search_routes") { setPage("route_lookup"); window.scrollTo({ top: 0, behavior: "smooth" }); }
                      else if (n.id === "timetable") { setPage("timetable"); window.scrollTo({ top: 0, behavior: "smooth" }); }
                    }}
                    style={{
                      background: isItemActive ? "linear-gradient(90deg, rgba(124, 58, 237, 0.16) 0%, rgba(124, 58, 237, 0.04) 100%)" : "none",
                      border: "none",
                      borderRadius: 12,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      color: isItemActive ? "#ffffff" : "#8e8a9f",
                      fontWeight: isItemActive ? 700 : 600,
                      fontSize: 13.5,
                      padding: "10px 16px",
                      width: "100%",
                      textAlign: "left",
                      fontFamily: "inherit",
                      borderLeft: isItemActive ? "4px solid #a855f7" : "4px solid transparent",
                      transition: "all 0.15s ease"
                    }}
                    onMouseEnter={e => {
                      if (!isItemActive) {
                        e.currentTarget.style.background = "rgba(255, 255, 255, 0.04)";
                        e.currentTarget.style.color = "#ffffff";
                      }
                    }}
                    onMouseLeave={e => {
                      if (!isItemActive) {
                        e.currentTarget.style.background = "none";
                        e.currentTarget.style.color = "#8e8a9f";
                      }
                    }}
                  >
                    <Ic n={n.icon} s={15} c={isItemActive ? "#a855f7" : "#8e8a9f"} />
                    <span>{n.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* TOOLS & SERVICES */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#534f6d", textTransform: "uppercase", letterSpacing: "0.08em", padding: "10px 16px 6px" }}>Tools & Services</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                { id: "favourites", icon: "star", label: "Favourites", right: <span style={{ background: "#7c3aed", color: "#ffffff", borderRadius: 10, fontSize: 9, fontWeight: 800, padding: "2px 6px", marginLeft: "auto" }}>3</span> },
                { id: "fare_calculator", icon: "table", label: "Fare Calculator" },
                { id: "stops_info", icon: "gps", label: "Stops Info", sub: "Nearest bus stops" },
                { id: "route_lookup", icon: "route", label: "Route Lookup" },
                { id: "alerts_updates", icon: "bell", label: "Alerts & Updates", sub: "Service & traffic alerts" },
                { id: "weather_alerts", icon: "sparkles", label: "Weather Alerts", sub: "Rain & forecast alerts" }
              ].map(n => {
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (n.id === "favourites") {
                        setPage("dashboard");
                        setDashView("saved_places");
                        if (isMobile) setMobileSidebarOpen(false);
                      } else if (n.id === "fare_calculator") {
                        setShowFareCalc(true);
                      } else if (n.id === "stops_info") {
                        setShowStopsInfo(true);
                      } else if (n.id === "route_lookup") {
                        if (isMobile) setMobileSidebarOpen(false);
                        setPage("route_lookup");
                        window.scrollTo({ top: 0, behavior: "smooth" });
                      } else if (n.id === "weather_alerts") {
                        setShowWeatherModal(true);
                      } else if (n.id === "alerts_updates") {
                        setPage("dashboard");
                        setDashView("quick_actions");
                        if (isMobile) setMobileSidebarOpen(false);
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      borderRadius: 12,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      color: "#8e8a9f",
                      fontWeight: 600,
                      fontSize: 13.5,
                      padding: "8px 16px",
                      width: "100%",
                      textAlign: "left",
                      fontFamily: "inherit",
                      borderLeft: "4px solid transparent",
                      transition: "all 0.15s ease"
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = "rgba(255, 255, 255, 0.04)";
                      e.currentTarget.style.color = "#ffffff";
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = "none";
                      e.currentTarget.style.color = "#8e8a9f";
                    }}
                  >
                    <Ic n={n.icon} s={15} c="#8e8a9f" />
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", width: "100%" }}>
                        <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.label}</span>
                        {n.right || null}
                      </div>
                      {n.sub && <span style={{ fontSize: 9.5, color: "#534f6d", fontWeight: 500, marginTop: 2 }}>{n.sub}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* MY SPACE */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#534f6d", textTransform: "uppercase", letterSpacing: "0.08em", padding: "10px 16px 6px" }}>My Space</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                { id: "my_garage", icon: "car", label: "My Garage", onAdd: () => setGarageOpen(true) },
                { id: "digital_glovebox", icon: "folder", label: "Digital Glovebox", onAdd: () => setGloveboxOpen(true) }
              ].map(n => {
                return (
                  <div
                    key={n.id}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      padding: "4px 8px 4px 16px",
                      borderRadius: 12,
                      transition: "all 0.15s ease"
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = "rgba(255, 255, 255, 0.04)";
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = "none";
                    }}
                  >
                    <div style={{ display: "flex", alignItems: "center", gap: 12, flex: 1, cursor: "pointer" }} onClick={() => {
                      setPage("dashboard");
                      setDashView(n.id);
                      if (isMobile) setMobileSidebarOpen(false);
                    }}>
                      <Ic n={n.icon} s={15} c="#8e8a9f" />
                      <span style={{ fontSize: 13.5, color: "#8e8a9f", fontWeight: 600 }}>{n.label}</span>
                    </div>
                    <button
                      onClick={(e) => { 
                        e.stopPropagation(); 
                        setPage("dashboard"); 
                        setDashView(n.id);
                        n.onAdd(); 
                        if (isMobile) setMobileSidebarOpen(false);
                      }}
                      style={{
                        background: "none",
                        border: "1px solid #c084fc",
                        borderRadius: 6,
                        color: "#c084fc",
                        fontSize: 9.5,
                        fontWeight: 800,
                        padding: "3px 6px",
                        cursor: "pointer",
                        transition: "all 0.15s"
                      }}
                      onMouseEnter={e => {
                        e.currentTarget.style.background = "#a855f7";
                        e.currentTarget.style.color = "#ffffff";
                        e.currentTarget.style.borderColor = "#a855f7";
                      }}
                      onMouseLeave={e => {
                        e.currentTarget.style.background = "none";
                        e.currentTarget.style.color = "#c084fc";
                        e.currentTarget.style.borderColor = "#c084fc";
                      }}
                    >
                      + Add
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* OTHER */}
          <div>
            <div style={{ fontSize: 10, fontWeight: 800, color: "#534f6d", textTransform: "uppercase", letterSpacing: "0.08em", padding: "10px 16px 6px" }}>Other</div>
            <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
              {[
                { id: "help_support", icon: "chat", label: "Help & Support", sub: "FAQs & contact" },
                { id: "settings", icon: "settings", label: "Settings" }
              ].map(n => {
                return (
                  <button
                    key={n.id}
                    onClick={() => {
                      if (n.id === "help_support") {
                        // Open Chatbot
                        const widget = document.getElementById("chatbot-toggle-btn");
                        if (widget) widget.click();
                      } else if (n.id === "settings") {
                        setShowSettings(true);
                      }
                    }}
                    style={{
                      background: "none",
                      border: "none",
                      borderRadius: 12,
                      cursor: "pointer",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      color: C.muted,
                      fontWeight: 600,
                      fontSize: 13.5,
                      padding: "8px 16px",
                      width: "100%",
                      textAlign: "left",
                      fontFamily: "inherit",
                      borderLeft: "4px solid transparent",
                      transition: "all 0.15s ease"
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = "#f9f9fc";
                      e.currentTarget.style.color = "#1e1b24";
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = "none";
                      e.currentTarget.style.color = C.muted;
                    }}
                  >
                    <Ic n={n.icon} s={15} c={C.muted} />
                    <div style={{ flex: 1, display: "flex", flexDirection: "column", minWidth: 0 }}>
                      <span style={{ whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{n.label}</span>
                      {n.sub && <span style={{ fontSize: 9.5, color: "#94a3b8", fontWeight: 500, marginTop: 2 }}>{n.sub}</span>}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Cityscape graphic at bottom of sidebar */}
        <div style={{
          margin: "16px",
          padding: "20px 16px 16px 16px",
          background: "linear-gradient(135deg, #302b47 0%, #1f1c2e 100%)",
          border: "1px solid rgba(255, 255, 255, 0.08)",
          borderRadius: 20,
          color: "#ffffff",
          position: "relative",
          overflow: "hidden",
          boxShadow: "rgba(0, 0, 0, 0.2) 0 4px 12px",
          height: 110,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between"
        }}>
          <div>
            <div style={{ fontSize: 13, fontWeight: 900, color: "#ffffff", lineHeight: "1.2" }}>Move Bengaluru</div>
            <div style={{ fontSize: 13, fontWeight: 900, color: "#c084fc", lineHeight: "1.2", marginTop: 2 }}>Forward</div>
          </div>
          
          <div style={{ fontSize: 10, color: "#b3afcb", fontWeight: 600, maxWidth: "60%", lineHeight: "1.3" }}>
            Plan smart. Save time. Reduce carbon footprint.
          </div>

          <div style={{
            position: "absolute",
            bottom: 0,
            right: 0,
            width: "45%",
            height: "80%",
            opacity: 0.7,
            pointerEvents: "none",
            overflow: "hidden"
          }}>
            <img src={heroImg} alt="Bengaluru Cityscape" style={{ width: "100%", height: "100%", objectFit: "contain", transform: "scale(1.2)", transformOrigin: "bottom right" }} />
          </div>
        </div>
      </aside>

      {/* MAIN CONTENT CONTAINER */}
      <div style={{
        flex: 1,
        marginLeft: isMobile ? 0 : 272,
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        width: isMobile ? "100%" : "calc(100% - 272px)",
        maxWidth: "100vw",
        overflowX: "hidden"
      }}>
        {/* TOP HEADER */}
        <header style={{
          height: isMobile ? 58 : 64,
          background: currentTheme === "light" ? "rgba(255, 255, 255, 0.88)" : "rgba(15, 19, 34, 0.88)",
          backdropFilter: "blur(16px)",
          borderBottom: `1px solid ${C.border}`,
          padding: isMobile ? "0 14px" : "0 28px",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          position: "sticky",
          top: 0,
          zIndex: 90
        }}>
          {/* Greeting depending on page + Mobile Hamburger Menu */}
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            {isMobile && (
              <button
                onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border2}`,
                  borderRadius: 10,
                  width: 38,
                  height: 38,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: C.text,
                  padding: 0
                }}
                aria-label="Toggle navigation menu"
              >
                <Ic n="menu" s={18} c={C.text} sw={2.2} />
              </button>
            )}
            <div>
              <div style={{ fontSize: isMobile ? 9.5 : 11, color: C.muted, fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" }}>Welcome Back</div>
              <div style={{ fontSize: isMobile ? 14 : 16, fontWeight: 800, color: C.text, marginTop: 1 }}>{user} 👋</div>
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: isMobile ? 6 : 12 }}>
            {/* Partner Simulation Header Button */}
            <button
              onClick={() => { setPage("simulation"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? 4 : 6,
                background: page === "simulation"
                  ? "linear-gradient(135deg, #0ea5e9 0%, #6366f1 100%)"
                  : C.surface,
                border: page === "simulation" ? "1.5px solid #38bdf8" : `1px solid ${C.border2}`,
                padding: isMobile ? "6px 10px" : "8px 14px",
                borderRadius: isMobile ? 11 : 14,
                color: page === "simulation" ? "#ffffff" : C.text,
                fontWeight: 800,
                fontSize: isMobile ? 11 : 12.5,
                cursor: "pointer",
                boxShadow: page === "simulation" ? "0 4px 14px rgba(14, 165, 233, 0.35)" : "none",
                transition: "all 0.15s ease",
                fontFamily: "inherit"
              }}
              title="Open Mobility Partner Simulation (Ola, Uber, Namma Yatri, Rapido)"
            >
              <Ic n="activity" s={isMobile ? 13 : 14} c={page === "simulation" ? "#ffffff" : "#38bdf8"} sw={2.2} />
              <span>Simulation</span>
            </button>

            {/* Ride Mode Header Button */}
            <button
              onClick={() => handleOpenRideMode()}
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? 5 : 8,
                background: "linear-gradient(135deg, #7c3aed 0%, #6d28d9 100%)",
                border: "none",
                padding: isMobile ? "6px 12px" : "8px 16px",
                borderRadius: isMobile ? 12 : 16,
                color: "#ffffff",
                fontWeight: 800,
                fontSize: isMobile ? 11.5 : 13,
                cursor: "pointer",
                boxShadow: "0 4px 14px rgba(124, 58, 237, 0.4)",
                transition: "transform 0.15s ease",
                fontFamily: "inherit"
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "none")}
              title="Enter Live Bus / Metro Tracking Mode"
            >
              <span style={{ fontSize: isMobile ? 14 : 16 }}>🚌</span>
              <span>Ride Mode</span>
            </button>

            {/* Smart Suggestions Header Button (Stores ignored & active partner insights) */}
            <button
              onClick={() => setShowSmartSuggestionsModal(true)}
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? 5 : 7,
                background: partnerInsights.length > 0
                  ? "linear-gradient(135deg, rgba(245, 158, 11, 0.2), rgba(124, 58, 237, 0.24))"
                  : C.surface,
                border: partnerInsights.length > 0
                  ? "1.5px solid rgba(245, 158, 11, 0.55)"
                  : `1px solid ${C.border2}`,
                padding: isMobile ? "6px 10px" : "8px 14px",
                borderRadius: isMobile ? 12 : 16,
                color: partnerInsights.length > 0 ? C.text : C.muted,
                fontWeight: 800,
                fontSize: isMobile ? 11 : 12.5,
                cursor: "pointer",
                boxShadow: partnerInsights.length > 0 ? "0 0 16px rgba(245, 158, 11, 0.25)" : "none",
                transition: "transform 0.15s ease",
                fontFamily: "inherit",
              }}
              onMouseEnter={(e) => (e.currentTarget.style.transform = "scale(1.03)")}
              onMouseLeave={(e) => (e.currentTarget.style.transform = "none")}
              title="View Smart Mobility Partner Suggestions for this journey"
            >
              <span style={{ fontSize: isMobile ? 13 : 15 }}>✨</span>
              <span>{isMobile ? "Smart" : "Smart Suggestions"}</span>
              {partnerInsights.length > 0 && (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: "0 5px",
                    borderRadius: 999,
                    background: "linear-gradient(135deg, #f59e0b, #ec4899)",
                    color: "#ffffff",
                    fontSize: 10,
                    fontWeight: 900,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {partnerInsights.length}
                </span>
              )}
            </button>

            {/* Live Telemetry & Weather Pill (desktop only to prevent header clutter on mobile) */}
            {!isMobile && (
              <div style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                background: weatherMeta?.origin ? "linear-gradient(135deg, rgba(124,58,237,0.08), rgba(16,185,129,0.08))" : C.dim,
                border: `1px solid ${weatherMeta?.origin ? "rgba(124,58,237,0.3)" : C.border}`,
                padding: "7px 14px",
                borderRadius: 14,
              }}>
                <span style={{ fontSize: 16 }}>{weatherMeta?.origin ? "🌦️" : "🛰️"}</span>
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, lineHeight: 1.1 }}>
                    {weatherMeta?.origin?.temperature != null ? `${weatherMeta.origin.temperature}°C · ${weatherMeta.origin.condition || "Live"}` : "Bengaluru Live Grid"}
                  </div>
                  <div style={{ fontSize: 10, color: weatherMeta?.origin ? C.muted : "#10b981", fontWeight: 700, marginTop: 2 }}>
                    {weatherMeta?.origin ? `${weatherMeta.origin.rain_probability ?? 0}% Rain Chance` : "GTFS-RT Telemetry Ready"}
                  </div>
                </div>
              </div>
            )}

            {/* Date/Time & Calendar Button (clickable to inspect journeys or schedule rides) */}
            <button
              onClick={() => { refreshCalendar(); setPage("calendar"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
              title="Open Ride Calendar — view journeys taken & add future ride notes"
              style={{
                display: "flex",
                alignItems: "center",
                gap: isMobile ? 6 : 10,
                background: page === "calendar"
                  ? "linear-gradient(135deg, rgba(124, 58, 237, 0.22), rgba(245, 158, 11, 0.14))"
                  : C.dim,
                border: page === "calendar"
                  ? "1.5px solid rgba(168, 85, 247, 0.55)"
                  : `1px solid ${C.border}`,
                padding: isMobile ? "6px 10px" : "7px 14px",
                borderRadius: isMobile ? 12 : 16,
                cursor: "pointer",
                fontFamily: "inherit",
                position: "relative",
              }}
            >
              <span style={{ fontSize: isMobile ? 15 : 17 }}>📅</span>
              {!isMobile && (
                <div style={{ textAlign: "left" }}>
                  <div style={{ fontSize: 12.5, fontWeight: 800, color: C.text, lineHeight: 1.1 }}>{nowTime()}</div>
                  <div style={{ fontSize: 10, color: C.muted, fontWeight: 700, marginTop: 2 }}>
                    {new Date().toLocaleDateString("en-IN", { day: "numeric", month: "short" })} · Calendar
                  </div>
                </div>
              )}
              {(calendarData?.due_reminders?.length || 0) > 0 && (
                <span
                  style={{
                    minWidth: 18,
                    height: 18,
                    padding: "0 5px",
                    borderRadius: 999,
                    background: "#f59e0b",
                    color: "#ffffff",
                    fontSize: 10,
                    fontWeight: 900,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  {calendarData.due_reminders.length}
                </span>
              )}
            </button>
            
            {/* Logout Button */}
            <button
              onClick={onLogout}
              style={{
                background: "rgba(239, 68, 68, 0.08)",
                border: "none",
                borderRadius: isMobile ? 10 : 14,
                width: isMobile ? 36 : 42,
                height: isMobile ? 36 : 42,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                cursor: "pointer",
                transition: "all 0.2s"
              }}
              onMouseEnter={e => { e.currentTarget.style.background = "#fee2e2"; e.currentTarget.style.transform = "scale(1.04)"; }}
              onMouseLeave={e => { e.currentTarget.style.background = "rgba(239, 68, 68, 0.08)"; e.currentTarget.style.transform = "none"; }}
              title="Logout"
            >
              <Ic n="logout" s={isMobile ? 15 : 16} c={C.red} sw={2.2} />
            </button>
          </div>
        </header>

        {/* MAIN BODY AREA */}
        <main style={{ padding: isMobile ? "14px 12px 84px" : "24px 28px", flex: 1, minHeight: "calc(100vh - 64px)", boxSizing: "border-box", maxWidth: "100%", overflowX: "hidden" }}>

        {/* DASHBOARD */}
        {page === "dashboard" && (
          <Dashboard
            token={token}
            username={user}
            onPlan={handleGoToPlan}
            onSelectRoute={(from_stop, to_stop) => {
              setSrc(from_stop);
              setDst(to_stop);
              handleGoToPlan();
            }}
            onLogout={onLogout}
            garageOpen={garageOpen}
            setGarageOpen={setGarageOpen}
            gloveboxOpen={gloveboxOpen}
            setGloveboxOpen={setGloveboxOpen}
            onRefreshVehicles={refreshVehicles}
            mapStyle={mapStyle}
            setMapStyle={setMapStyle}
            useOsm={useOsm}
            setUseOsm={setUseOsm}
            stops={stops}
            setShowWeatherModal={setShowWeatherModal}
            setShowStopsInfo={setShowStopsInfo}
            setShowSettings={setShowSettings}
            isMobile={isMobile}
            dashView={dashView}
            setDashView={setDashView}
          />
        )}

        {/* PLAN */}
        {page === "plan" && (
          <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "420px 1fr", gap: isMobile ? 16 : 20, alignItems: "start" }}>
            <div>
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 24, fontWeight: 900, letterSpacing: "-0.03em" }}>Plan your journey</div>
                <div style={{ fontSize: 13, color: C.muted, marginTop: 4 }}>BMTC · Namma Metro · Ola / Uber / Rapido / Namma Yatri · Personal Vehicle</div>
              </div>

              {/* Ride Mode Quick Banner CTA */}
              <div style={{
                margin: "0 0 14px 0",
                padding: "14px 18px",
                borderRadius: 14,
                background: "linear-gradient(135deg, #0f172a 0%, #1e1b4b 100%)",
                border: "1px solid rgba(99, 102, 241, 0.42)",
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                boxShadow: "0 6px 20px rgba(15, 23, 42, 0.14)"
              }}>
                <div>
                  <div style={{ fontSize: 13.5, fontWeight: 800, color: "#f8fafc", letterSpacing: "-0.01em" }}>
                    Onboard Transit Mode
                  </div>
                  <div style={{ fontSize: 11.5, color: "#cbd5e1", marginTop: 2 }}>
                    Live stop tracking & arrival voice alerts
                  </div>
                </div>
                <button
                  onClick={() => handleOpenRideMode()}
                  style={{
                    padding: "8px 14px",
                    borderRadius: 10,
                    background: "linear-gradient(135deg, #6366f1, #7c3aed)",
                    border: "none",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 700,
                    cursor: "pointer",
                    boxShadow: "0 3px 10px rgba(99, 102, 241, 0.32)",
                    whiteSpace: "nowrap",
                    fontFamily: "inherit"
                  }}
                >
                  Launch Ride Mode →
                </button>
              </div>

              <div style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 18, padding: 20, marginBottom: 14 }}>
                {/* Stop inputs */}
                <StopInput value={src} onChange={setSrc} placeholder="From — stop or area…" dot={C.green} options={stops.all} showGps={true} />
                <div style={{ display: "flex", justifyContent: "center", margin: "6px 0" }}>
                  <button onClick={() => { setSrc(dst); setDst(src); }} style={{ width: 30, height: 30, borderRadius: 8, background: C.surface, border: `1px solid ${C.border2}`, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <Ic n="swap" s={14} c={C.muted} />
                  </button>
                </div>
                <StopInput value={dst} onChange={setDst} placeholder="To — stop or area…" dot={C.red} options={stops.all} />

                {/* Departure Time */}
                <div style={{ marginTop: 16 }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input type="time" value={time} onChange={e => { setTime(e.target.value); setIsRealTime(!e.target.value); }}
                      style={{ flex: 1, background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}
                    />
                    <button onClick={() => { const n = nowTime(); setTime(n); setIsRealTime(true); if (results) { triggerSearch(src, dst, n); } }} style={{ background: C.accent + "18", border: `1px solid ${C.accent}44`, color: C.accent, borderRadius: 10, padding: "10px 14px", fontSize: 12, fontWeight: 800, cursor: "pointer", display: "flex", alignItems: "center", gap: 5, fontFamily: "inherit", whiteSpace: "nowrap" }}>
                      <Ic n="now" s={13} c={C.accent} /> Now
                    </button>
                  </div>
                </div>

                {/* Preference */}
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 11, color: C.muted, fontWeight: 700, marginBottom: 8, letterSpacing: "0.05em" }}>PREFERENCE</div>
                  <div style={{ display: "flex", gap: 6 }}>
                    {prefs.map(p => (
                      <button key={p.k} onClick={() => { setPref(p.k); if (results && src && dst) triggerSearch(src, dst, time || null, p.k, passengers); }} style={{ flex: 1, padding: "9px 4px", background: pref === p.k ? C.accent + "20" : C.surface, border: `1.5px solid ${pref === p.k ? C.accent : C.border2}`, borderRadius: 10, color: pref === p.k ? C.accent : C.muted, fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
                        {p.e} {p.l}
                      </button>
                    ))}
                  </div>
                </div>

                {/* No. of People */}
                <div style={{ marginTop: 14 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <span style={{ fontSize: 11, color: C.muted, fontWeight: 700, letterSpacing: "0.05em" }}>NO. OF PEOPLE</span>
                    <span style={{ fontSize: 11, fontWeight: 800, color: passengers > 1 ? "#f59e0b" : C.accent }}>
                      👥 {passengers} {passengers === 1 ? "Person" : "People"}
                    </span>
                  </div>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    {[1, 2, 3, 4, 5].map(n => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setPassengers(n)}
                        style={{
                          flex: 1,
                          padding: "8px 0",
                          borderRadius: 10,
                          background: passengers === n ? `${C.accent}22` : C.surface,
                          border: `1.5px solid ${passengers === n ? C.accent : C.border2}`,
                          color: passengers === n ? C.accent : C.text,
                          fontSize: 12.5,
                          fontWeight: 800,
                          cursor: "pointer",
                          fontFamily: "inherit",
                        }}
                      >
                        {n}
                      </button>
                    ))}
                    <div style={{ display: "flex", alignItems: "center", gap: 4, background: C.surface, border: `1.5px solid ${passengers >= 6 ? C.accent : C.border2}`, borderRadius: 10, padding: "4px 6px" }}>
                      <button type="button" onClick={() => setPassengers(p => Math.max(1, p - 1))} style={{ background: "none", border: "none", color: C.muted, fontWeight: 900, cursor: "pointer", fontSize: 14, padding: "2px 6px" }}>−</button>
                      <span style={{ fontSize: 12, fontWeight: 800, color: passengers >= 6 ? C.accent : C.muted, minWidth: 20, textAlign: "center" }}>{passengers >= 6 ? passengers : "6+"}</span>
                      <button type="button" onClick={() => setPassengers(p => Math.min(12, p + 1))} style={{ background: "none", border: "none", color: C.accent, fontWeight: 900, cursor: "pointer", fontSize: 14, padding: "2px 6px" }}>+</button>
                    </div>
                  </div>
                  {passengers > 1 && (
                    <div style={{ fontSize: 10.5, color: "#f59e0b", fontWeight: 700, marginTop: 6 }}>
                      🚫 1-seater Bike/Moto excluded · Fares & vehicle sizes tailored for {passengers} travellers
                    </div>
                  )}
                </div>

                {/* Vehicle Selection dropdown */}
                <div style={{ marginTop: 14 }}>
                  <div style={{ fontSize: 11, color: C.muted, fontWeight: 700, marginBottom: 8, letterSpacing: "0.05em" }}>VEHICLE (FOR OWN VEHICLE COST ESTIMATE)</div>
                  <select value={selectedVehicle} onChange={e => setSelectedVehicle(e.target.value)} style={{ width: "100%", background: C.surface, border: `1.5px solid ${C.border2}`, borderRadius: 10, color: C.text, padding: "10px 12px", fontSize: 13, outline: "none", fontFamily: "inherit" }}>
                    <option value="">Default Vehicle (ICE Car)</option>
                    {userVehicles.map(v => (
                      <option key={v.id} value={`custom: ${v.name} | ${v.fuel_type} | ${v.efficiency}`}>
                        🚗 {v.name} ({v.fuel_type} · {v.efficiency} {v.fuel_type === "EV" ? "km/kWh" : "km/L"})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Error */}
                {error && (
                  <div style={{ marginTop: 12, background: C.red + "18", border: `1px solid ${C.red}44`, borderRadius: 10, padding: "10px 12px", display: "flex", gap: 8, alignItems: "flex-start" }}>
                    <Ic n="alert" s={14} c={C.red} />
                    <div style={{ fontSize: 12, color: C.red }}>{error}</div>
                  </div>
                )}

                {/* Main search button */}
                <button onClick={search} disabled={loading || !src || !dst} style={{ width: "100%", marginTop: 18, background: loading || !src || !dst ? C.dim : `linear-gradient(135deg, ${C.accent}, #ea580c)`, border: "none", color: "white", borderRadius: 12, padding: "14px", fontSize: 15, fontWeight: 800, cursor: loading ? "wait" : !src || !dst ? "not-allowed" : "pointer", boxShadow: src && dst ? `0 4px 24px ${C.accent}40` : "none", display: "flex", alignItems: "center", justifyContent: "center", gap: 8, fontFamily: "inherit" }}>
                  {loading ? (
                    <><div style={{ width: 16, height: 16, borderRadius: "50%", border: "2px solid white", borderTopColor: "transparent", animation: "spin 0.8s linear infinite" }} />Comparing options…</>
                  ) : (
                    <><Ic n="arrow" s={18} c="white" sw={2.5} />Compare All Options</>
                  )}
                </button>
              </div>

              {/* Fare Calculator Panel */}
              {showFareCalc && <FareCalculatorPanel onClose={() => setShowFareCalc(false)} stops={stops} src={src} dst={dst} />}

              {/* Stops Info Panel */}
              {showStopsInfo && <StopsInfoPanel onClose={() => setShowStopsInfo(false)} stops={stops} />}
            </div>

            <div style={{ height: isMobile ? 280 : "calc(100vh - 120px)", position: isMobile ? "static" : "sticky", top: 72, marginTop: isMobile ? 16 : 0, borderRadius: 16, overflow: "hidden" }}>
              <GoogleMap key="dashboard-map" src={src} dst={dst} segments={null} activeMode={null} activeSegmentIndex={null} setActiveSegmentIndex={() => { }} useOsm={useOsm} setUseOsm={setUseOsm} mapStyle={mapStyle} />
            </div>
          </div>
        )}

        {/* RIDE CALENDAR & REMINDERS PAGE */}
        {page === "calendar" && (
          <RideCalendarView
            calendarData={calendarData}
            loading={calendarLoading}
            currentSrc={src}
            currentDst={dst}
            currentMode={selected}
            onCreateReminder={async (payload) => {
              if (!token) return;
              await apiCreateCalendarReminder(token, payload);
              await refreshCalendar();
            }}
            onToggleReminderDone={async (id, completed) => {
              if (!token) return;
              await apiUpdateCalendarReminder(token, id, { completed });
              await refreshCalendar();
            }}
            onDeleteReminder={async (id) => {
              if (!token) return;
              await apiDeleteCalendarReminder(token, id);
              await refreshCalendar();
            }}
            onPlanRoute={(fromStop, toStop, modeChoice) => {
              setSrc(fromStop);
              setDst(toStop);
              if (modeChoice && modeChoice !== "note" && modeChoice !== "search") {
                setSelected(modeChoice);
              }
              triggerSearch(fromStop, toStop);
            }}
            onBack={() => {
              if (results) setPage("results");
              else setPage("dashboard");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            themeColors={C}
            isMobile={isMobile}
          />
        )}

        {/* TIMETABLE PAGE */}
        {page === "timetable" && (
          <div style={{ maxWidth: 960, margin: "0 auto", width: "100%", paddingBottom: 40 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <button
                onClick={() => {
                  if (results) setPage("results");
                  else setPage("dashboard");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: "8px 14px",
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.text,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                ← Back
              </button>
              <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>Transit Timetables & Schedules</div>
            </div>
            <TimetablePanel
              onClose={() => {
                if (results) setPage("results");
                else setPage("dashboard");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              stops={stops}
              src={src}
              dst={dst}
            />
          </div>
        )}

        {/* ROUTE LOOKUP PAGE */}
        {page === "route_lookup" && (
          <div style={{ maxWidth: 960, margin: "0 auto", width: "100%", paddingBottom: 40 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
              <button
                onClick={() => {
                  if (results) setPage("results");
                  else setPage("dashboard");
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                style={{
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 10,
                  padding: "8px 14px",
                  fontSize: 12,
                  fontWeight: 700,
                  color: C.text,
                  cursor: "pointer",
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                  fontFamily: "inherit"
                }}
              >
                ← Back
              </button>
              <div style={{ fontSize: 13, color: C.muted, fontWeight: 600 }}>Transit Route Lookup & Sequences</div>
            </div>
            <RouteSearchPanel
              onClose={() => {
                if (results) setPage("results");
                else setPage("dashboard");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            />
          </div>
        )}

        {/* DEDICATED ALL BMTC BUSES FULL PAGE */}
        {page === "all_buses" && results && (
          <div style={{ maxWidth: 1120, margin: "0 auto", width: "100%", paddingBottom: 32 }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 10, marginBottom: 14 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <button
                  onClick={() => {
                    setShowAllBuses(false);
                    setPage("results");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  style={{
                    background: C.card, border: `1px solid ${C.border2}`, borderRadius: 10,
                    padding: "8px 14px", fontSize: 12, fontWeight: 800, color: C.accent,
                    cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  ← Back to {modeDetailPage === "bmtc" ? "BMTC Route" : "All Modes"}
                </button>
                <button
                  onClick={() => {
                    setModeDetailPage(null);
                    setShowAllBuses(false);
                    setPage("results");
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  style={{
                    background: C.surface, border: `1px solid ${C.border}`, borderRadius: 10,
                    padding: "8px 12px", fontSize: 12, fontWeight: 700, color: C.muted,
                    cursor: "pointer", fontFamily: "inherit",
                  }}
                >
                  All Modes
                </button>
              </div>
              <div style={{ fontSize: 12.5, color: C.muted, fontWeight: 600 }}>
                {formatPlaceName(src, "Current Origin")} → {formatPlaceName(dst, "Destination")} · Sorted by Frequency &amp; Cost
              </div>
            </div>
            <AllBusesPanel
              src={src}
              dst={dst}
              time={time}
              fullPage={true}
              isMobile={isMobile}
              onClose={() => {
                setShowAllBuses(false);
                setPage("results");
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              onSelectBus={handleSelectBus}
            />
          </div>
        )}

        {/* PARTNER MOBILITY SIMULATION STUDIO PAGE */}
        {page === "simulation" && (
          <PartnerSimulationStudio
            initialSource={src}
            initialDestination={dst}
            passengers={passengers}
            onBack={() => {
              if (results) setPage("results");
              else setPage("dashboard");
              window.scrollTo({ top: 0, behavior: "smooth" });
            }}
            onTriggerPopupDemo={(popupPayload) => {
              setDismissedInsightIds((prev) => prev.filter((id) => id !== popupPayload.id));
              setPartnerInsights((prev) => [popupPayload, ...(prev || []).filter((i) => i.id !== popupPayload.id)]);
            }}
            themeColors={C}
            isMobile={isMobile}
          />
        )}

        {/* RESULTS */}
        {page === "results" && results && (
          isNavigating ? (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "410px 1fr", gap: 20, alignItems: "start" }}>
              {/* Left Side: Full-Height Separated Glowing Hub Cockpit */}
              <div style={{ display: "flex", flexDirection: "column", gap: 12, position: isMobile ? "static" : "sticky", top: 72, height: isMobile ? "auto" : "calc(100vh - 120px)" }}>
                <div style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  padding: "10px 14px",
                  borderRadius: 14,
                  background: "linear-gradient(135deg, rgba(16, 185, 129, 0.14), rgba(124, 58, 237, 0.14))",
                  border: "1.5px solid rgba(16, 185, 129, 0.45)",
                  boxShadow: "0 0 20px rgba(16, 185, 129, 0.18)",
                }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span style={{ width: 9, height: 9, background: "#10b981", borderRadius: "50%", boxShadow: "0 0 10px #10b981", animation: "livePulse 1.4s infinite" }} />
                    <span style={{ fontSize: 11.5, fontWeight: 900, color: "#10b981", letterSpacing: "0.06em" }}>LIVE NAVIGATION ACTIVE</span>
                    <span style={{
                      fontSize: 10,
                      fontWeight: 800,
                      padding: "2px 8px",
                      borderRadius: 999,
                      background: gpsNavProgress.completed
                        ? "rgba(16,185,129,0.22)"
                        : gpsNavProgress.startedAtSource
                          ? "rgba(59,130,246,0.18)"
                          : "rgba(245,158,11,0.18)",
                      color: gpsNavProgress.completed ? "#10b981" : gpsNavProgress.startedAtSource ? "#38bdf8" : "#f59e0b",
                    }}>
                      {gpsNavProgress.completed
                        ? "✅ GPS Journey Completed!"
                        : gpsNavProgress.startedAtSource
                          ? `🛰️ Source Locked · ${gpsNavProgress.distToDstKm != null ? `${gpsNavProgress.distToDstKm} km to dest` : "Tracking"}`
                          : "📍 Move near source GPS to start ride"}
                    </span>
                  </div>
                  <button onClick={handleStopNavigation} style={{ background: C.red + "18", border: `1px solid ${C.red}55`, color: C.red, borderRadius: 8, padding: "4px 10px", fontSize: 11, fontWeight: 800, cursor: "pointer", fontFamily: "inherit" }}>
                    Exit HUD
                  </button>
                </div>

                {gpsCompletionBanner && (
                  <div style={{
                    padding: "10px 14px",
                    borderRadius: 12,
                    background: "linear-gradient(135deg, rgba(16, 185, 129, 0.2), rgba(6, 182, 212, 0.14))",
                    border: "1.5px solid rgba(16, 185, 129, 0.5)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                  }}>
                    <div style={{ fontSize: 12, fontWeight: 800, color: C.text }}>
                      🎉 GPS Verified Completion: {gpsCompletionBanner.from} → {gpsCompletionBanner.to} ({gpsCompletionBanner.mode?.toUpperCase()} · ₹{gpsCompletionBanner.cost}) saved to Dashboard & Calendar!
                    </div>
                    <button onClick={() => setGpsCompletionBanner(null)} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontWeight: 800 }}>✕</button>
                  </div>
                )}

                <PremiumJourneyHub
                  activeTab={hubTab}
                  setActiveTab={setHubTab}
                  selectedMode={selected}
                  selectedData={selectedData}
                  src={src}
                  dst={dst}
                  liveBusData={liveBusData}
                  isNavigating={isNavigating}
                  activeSegmentIndex={activeSegmentIndex}
                  setActiveSegmentIndex={setActiveSegmentIndex}
                  activeStepIndex={activeStepIndex}
                  setActiveStepIndex={setActiveStepIndex}
                  turnStepsBySeg={turnStepsBySeg}
                  activeTurnIdx={activeTurnIdx}
                  setActiveTurnIdx={setActiveTurnIdx}
                  distToNextTurnM={distToNextTurnM}
                  gpsAccuracy={gpsAccuracy}
                  onStartNavigation={handleStartNavigation}
                  onStopNavigation={handleStopNavigation}
                  onOpenRideMode={handleOpenRideMode}
                  onQuickSwitchBus={handleSelectBus}
                  setMapView={setMapView}
                  gpsSpeed={gpsSpeed}
                  gpsHeading={gpsHeading}
                  themeColors={C}
                  modeColors={MC}
                  isMobile={isMobile}
                  renderTravelGuide={() => (
                    <TravelGuide
                      guide={selectedData?.guide || []}
                      color={MC[selected]?.color || C.accent}
                      activeSegmentIndex={activeSegmentIndex}
                      setActiveSegmentIndex={setActiveSegmentIndex}
                      segments={selectedData?.segments}
                      setMapView={setMapView}
                    />
                  )}
                />
              </div>

              {/* Right Side: Map */}
              <div style={{ position: isMobile ? "static" : "sticky", top: 72, height: isMobile ? 300 : "calc(100vh - 120px)", marginTop: isMobile ? 16 : 0, borderRadius: 16, overflow: "hidden" }}>
                <GoogleMap
                  key="nav-map"
                  src={src}
                  dst={dst}
                  segments={selectedData?.segments}
                  activeMode={selected}
                  guide={selectedData?.guide}
                  activeSegmentIndex={activeStepIndex}
                  setActiveSegmentIndex={setActiveSegmentIndex}
                  useOsm={useOsm}
                  setUseOsm={setUseOsm}
                  isNavigating={isNavigating}
                  currentGpsCoords={currentGpsCoords}
                  gpsHeading={gpsHeading}
                  mapStyle={mapStyle}
                  liveBuses={selected === "bmtc" ? (liveBusData?.live_buses || selectedData?.live_tracking?.live_buses || []) : []}
                  nearestBus={selected === "bmtc" ? (liveBusData?.nearest_approaching_bus || selectedData?.live_tracking?.nearest_approaching_bus || null) : null}
                  showLiveBuses={showLiveBusesOnMap}
                  onToggleLiveBuses={() => setShowLiveBusesOnMap(v => !v)}
                  onTurnStepsLoaded={handleTurnStepsLoaded}
                />
              </div>
            </div>
          ) : (
            <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "minmax(0, 1fr) minmax(0, 1fr)", gap: isMobile ? 16 : 24, alignItems: "start" }}>
            <div style={{ minWidth: 0 }}>
              {/* Header */}
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20, flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 13, color: C.muted }}>Best routes for</div>
                  <div style={{ fontSize: isMobile ? 17 : 20, fontWeight: 900, letterSpacing: "-0.02em" }}>{formatPlaceName(src, "Current Origin")} → {formatPlaceName(dst, "Destination")}</div>
                  <div style={{ fontSize: 12, color: C.muted, marginTop: 2, display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                    <span>Departs {time || nowTime()} · Preference: {pref}</span>
                    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, background: C.surface, border: `1px solid ${C.border2}`, borderRadius: 999, padding: "2px 8px", fontSize: 11, fontWeight: 800, color: passengers > 1 ? "#f59e0b" : C.text }}>
                      👥
                      <button type="button" onClick={() => { const np = Math.max(1, passengers - 1); setPassengers(np); triggerSearch(src, dst, time || null, pref, np); }} style={{ background: "none", border: "none", color: C.muted, fontWeight: 900, cursor: "pointer", padding: "0 3px" }}>−</button>
                      <span>{passengers} {passengers === 1 ? "person" : "people"}</span>
                      <button type="button" onClick={() => { const np = Math.min(12, passengers + 1); setPassengers(np); triggerSearch(src, dst, time || null, pref, np); }} style={{ background: "none", border: "none", color: C.accent, fontWeight: 900, cursor: "pointer", padding: "0 3px" }}>+</button>
                    </span>
                  </div>
                </div>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", width: isMobile ? "100%" : "auto", justifyContent: isMobile ? "space-between" : "flex-end", alignItems: "center" }}>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <button onClick={() => setPage("plan")} style={{ background: "none", border: `1px solid ${C.border2}`, borderRadius: 8, color: C.muted, padding: "6px 11px", fontSize: 12, cursor: "pointer", fontFamily: "inherit" }}>← Edit</button>
                    {!modeDetailPage && [{ v: "cards", icon: "grid", label: "Modes" }, { v: "compare", icon: "table", label: "Compare" }, { v: "ai", icon: "zap", label: "AI Rank" }].map(b => (
                      <button key={b.v} onClick={() => setView(b.v)} style={{ background: view === b.v ? C.accent : C.card, border: `1px solid ${view === b.v ? C.accent : C.border2}`, borderRadius: 8, padding: "7px 12px", fontSize: 12, color: view === b.v ? "white" : C.muted, cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5, fontWeight: 600 }}>
                        <Ic n={b.icon} s={13} c={view === b.v ? "white" : C.muted} /> {b.label}
                      </button>
                    ))}
                    {modeDetailPage && (
                      <button onClick={() => setModeDetailPage(null)} style={{ background: C.card, border: `1px solid ${C.border2}`, borderRadius: 8, padding: "7px 14px", fontSize: 12, color: C.accent, fontWeight: 800, cursor: "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
                        ← All Modes
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Mode Switcher Tabs when in Single-Mode Detail View */}
              {modeDetailPage && (
                <div style={{ display: "flex", gap: 6, overflowX: "auto", paddingBottom: 10, marginBottom: 16 }}>
                  {results && Object.keys(results).map(mk => {
                    const isCur = modeDetailPage === mk;
                    return (
                      <button
                        key={mk}
                        onClick={() => { setSelected(mk); setModeDetailPage(mk); }}
                        style={{
                          background: isCur ? (MC[mk]?.color || C.accent) : C.card,
                          color: isCur ? "#ffffff" : C.muted,
                          border: `1px solid ${isCur ? (MC[mk]?.color || C.accent) : C.border2}`,
                          borderRadius: 10,
                          padding: "7px 14px",
                          fontSize: 12,
                          fontWeight: 700,
                          cursor: "pointer",
                          display: "flex",
                          alignItems: "center",
                          gap: 6,
                          whiteSpace: "nowrap",
                          fontFamily: "inherit",
                          boxShadow: isCur ? `0 4px 12px ${(MC[mk]?.color || C.accent)}33` : "none"
                        }}
                      >
                        <Ic n={MC[mk]?.icon || "route"} s={14} c={isCur ? "#ffffff" : (MC[mk]?.color || C.accent)} />
                        {MC[mk]?.short || MC[mk]?.label || mk}
                      </button>
                    );
                  })}
                </div>
              )}

              {/* DEDICATED SINGLE-MODE CONTENT */}
              {modeDetailPage ? (
                <div>
                  {/* Action Bar pinned cleanly at Top of Mode Detail Page */}
                  <div style={{
                    marginBottom: 12,
                    background: `linear-gradient(135deg, ${(MC[modeDetailPage]?.color || C.accent)}18, ${(MC[modeDetailPage]?.color || C.accent)}08)`,
                    border: `1.5px solid ${(MC[modeDetailPage]?.color || C.accent)}44`,
                    borderRadius: 14,
                    padding: "11px 16px",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    flexWrap: "wrap"
                  }}>
                    <div>
                      <div style={{ fontSize: 13.5, fontWeight: 900, color: C.text }}>{MC[modeDetailPage]?.label || modeDetailPage || "Transit"}</div>
                      <div style={{ fontSize: 11.5, color: MC[modeDetailPage]?.color || C.accent, fontWeight: 700 }}>
                        {selectedData?.time ? `${selectedData.time} min · ₹${selectedData.cost} · ${selectedData.distance} km` : "Ready to travel"}
                      </div>
                    </div>
                    <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                      {saveSuccessMsg && <span style={{ fontSize: 11.5, color: C.green, fontWeight: 700 }}>{saveSuccessMsg}</span>}
                      <button
                        onClick={() => {
                          let rideType = modeDetailPage === "metro" ? "METRO" : "BUS";
                          let busNo = selectedData?.all_direct && selectedData.all_direct.length > 0 ? selectedData.all_direct[0] : (selectedData?.segments?.[0]?.route || "500C");
                          let line = modeDetailPage === "metro" ? (selectedData?.line || selectedData?.segments?.find(s => s.type === "metro")?.route || "Purple Line") : undefined;
                          handleOpenRideMode({ type: rideType, busNumber: busNo, line: line });
                        }}
                        style={{
                          background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                          border: "none", borderRadius: 9, padding: "8px 14px", color: "white",
                          fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
                          display: "inline-flex", alignItems: "center", gap: 5
                        }}
                      >
                        <span>🚀</span> Ride Mode
                      </button>
                      <button
                        onClick={handleStartNavigation}
                        style={{
                          background: MC[modeDetailPage]?.color || C.accent,
                          border: "none", borderRadius: 9, padding: "8px 16px", color: "white",
                          fontSize: 12, fontWeight: 800, cursor: "pointer", fontFamily: "inherit",
                          display: "inline-flex", alignItems: "center", gap: 5
                        }}
                      >
                        <Ic n="share" s={13} c="white" /> Start Nav
                      </button>
                      <button
                        onClick={handleSaveJourney}
                        disabled={saving}
                        style={{
                          background: C.card, border: `1px solid ${C.border2}`, borderRadius: 9,
                          padding: "8px 12px", color: C.muted, fontSize: 11.5, fontWeight: 700,
                          cursor: saving ? "wait" : "pointer", fontFamily: "inherit",
                          display: "inline-flex", alignItems: "center", gap: 4
                        }}
                      >
                        <Ic n="save" s={12} c={C.muted} /> {saving ? "..." : "Save"}
                      </button>
                    </div>
                  </div>

                  <div style={{ marginBottom: 12 }}>
                    {(() => {
                      const m = modeDetailPage;
                      const recInfo = recommendations?.find(r => r.mode === m);
                      const baseData = (m === "cab" && selectedCabVehicle) ? {
                        ...results.cab,
                        ...selectedCabVehicle,
                        segments: selectedCabVehicle.segments,
                        guide: selectedCabVehicle.guide,
                        cost: selectedCabVehicle.cost,
                        time: selectedCabVehicle.time,
                        distance: selectedCabVehicle.distance,
                      } : (m === "multimodal" && selectedMultimodalOption) ? {
                        ...results.multimodal,
                        ...selectedMultimodalOption,
                        segments: selectedMultimodalOption.segments,
                        guide: selectedMultimodalOption.guide,
                        cost: selectedMultimodalOption.cost,
                        time: selectedMultimodalOption.time,
                        distance: selectedMultimodalOption.distance,
                      } : results[m];

                      const cardData = {
                        ...baseData,
                        ...(m === "bmtc" && liveBusData ? { live_tracking: liveBusData } : {}),
                        aiRank: recInfo ? recommendations.indexOf(recInfo) + 1 : null,
                        aiScore: recInfo ? recInfo.score : null
                      };

                      return (
                        <ResultCard
                          key={m}
                          modeKey={m}
                          data={cardData}
                          selected={m}
                          onSelect={setSelected}
                          selectedCabVehicle={selectedCabVehicle}
                          setSelectedCabVehicle={setSelectedCabVehicle}
                          selectedMultimodalOption={selectedMultimodalOption}
                          setSelectedMultimodalOption={setSelectedMultimodalOption}
                          onOpenRideMode={handleOpenRideMode}
                          onStartNavigation={handleStartNavigation}
                          onOpenSeeAllBuses={() => {
                            setPage("all_buses");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          onQuickSwitchBus={handleSelectBus}
                          isDetailView={true}
                        />
                      );
                    })()}
                  </div>
                </div>
              ) : view === "ai" ? (
                <AIRecommendationsPanel
                  recommendations={recommendations}
                  results={results}
                  selected={selected}
                  setSelected={(m) => { setSelected(m); setModeDetailPage(m); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                  mc={MC}
                  selectedCabVehicle={selectedCabVehicle}
                  setSelectedCabVehicle={setSelectedCabVehicle}
                  selectedMultimodalOption={selectedMultimodalOption}
                  setSelectedMultimodalOption={setSelectedMultimodalOption}
                />
              ) : view === "cards" ? (
                <>
                  {/* Ultra-compact 1-line strip for Traffic / Weather / Top AI Pick */}
                  <div style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between",
                    flexWrap: "wrap", gap: 8, marginBottom: 10, padding: "8px 12px",
                    borderRadius: 12, background: C.surface, border: `1px solid ${C.border}`, fontSize: 11.5
                  }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap", color: C.muted }}>
                      {trafficMeta?.level && <span>🚦 <strong style={{ color: C.text }}>{trafficMeta.level}</strong></span>}
                      {weatherMeta?.destination && <span>🌦️ <strong style={{ color: C.text }}>{weatherMeta.destination.temperature}°C</strong> ({weatherMeta.destination.rain_probability}% rain)</span>}
                      {recommendations?.[0] && (
                        <span>🏆 AI Best: <strong style={{ color: MC[recommendations[0].mode]?.color || C.accent }}>{MC[recommendations[0].mode]?.short || recommendations[0].mode}</strong></span>
                      )}
                    </div>
                    <button
                      onClick={() => setView("ai")}
                      style={{
                        background: "rgba(124, 58, 237, 0.14)", border: "1px solid rgba(124, 58, 237, 0.35)",
                        color: "#c4b5fd", borderRadius: 8, padding: "4px 10px", fontSize: 11, fontWeight: 800,
                        cursor: "pointer", fontFamily: "inherit"
                      }}
                    >
                      View AI Ranking →
                    </button>
                  </div>

                  {/* Modality Result Cards Grid (BMTC, Metro, Cabs, Own Vehicle) */}
                  <div style={{
                    display: "grid",
                    gridTemplateColumns: isMobile ? "1fr" : "repeat(2, minmax(0, 1fr))",
                    gap: 12,
                    marginBottom: 16
                  }}>
                    {results && Object.keys(results)
                      .sort((a, b) => (a === "walk" ? -1 : b === "walk" ? 1 : 0))
                      .map(m => {
                      const recInfo = recommendations?.find(r => r.mode === m);
                      const baseData = (m === "cab" && selectedCabVehicle) ? {
                        ...results.cab,
                        ...selectedCabVehicle,
                        segments: selectedCabVehicle.segments,
                        guide: selectedCabVehicle.guide,
                        cost: selectedCabVehicle.cost,
                        time: selectedCabVehicle.time,
                        distance: selectedCabVehicle.distance,
                      } : (m === "multimodal" && selectedMultimodalOption) ? {
                        ...results.multimodal,
                        ...selectedMultimodalOption,
                        segments: selectedMultimodalOption.segments,
                        guide: selectedMultimodalOption.guide,
                        cost: selectedMultimodalOption.cost,
                        time: selectedMultimodalOption.time,
                        distance: selectedMultimodalOption.distance,
                      } : results[m];

                      const cardData = {
                        ...baseData,
                        ...(m === "bmtc" && liveBusData ? { live_tracking: liveBusData } : {}),
                        aiRank: recInfo ? recommendations.indexOf(recInfo) + 1 : null,
                        aiScore: recInfo ? recInfo.score : null
                      };

                      return (
                        <ResultCard
                          key={m}
                          modeKey={m}
                          data={cardData}
                          selected={selected}
                          onSelect={(modeKey) => {
                            setSelected(modeKey);
                            setModeDetailPage(modeKey);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          onOpenModeDetail={(modeKey) => {
                            setSelected(modeKey);
                            setModeDetailPage(modeKey);
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          onOpenSeeAllBuses={() => {
                            setSelected("bmtc");
                            setModeDetailPage("bmtc");
                            setPage("all_buses");
                            window.scrollTo({ top: 0, behavior: "smooth" });
                          }}
                          onQuickSwitchBus={handleSelectBus}
                          selectedCabVehicle={selectedCabVehicle}
                          setSelectedCabVehicle={setSelectedCabVehicle}
                          selectedMultimodalOption={selectedMultimodalOption}
                          setSelectedMultimodalOption={setSelectedMultimodalOption}
                          onOpenRideMode={handleOpenRideMode}
                          onStartNavigation={handleStartNavigation}
                        />
                      );
                    })}
                  </div>
                </>
              ) : (
                <CompareTable results={{
                  ...results,
                  cab: selectedCabVehicle ? {
                    ...results.cab,
                    ...selectedCabVehicle,
                    segments: selectedCabVehicle.segments,
                    guide: selectedCabVehicle.guide,
                    cost: selectedCabVehicle.cost,
                    time: selectedCabVehicle.time,
                    distance: selectedCabVehicle.distance,
                  } : results.cab,
                  multimodal: selectedMultimodalOption ? {
                    ...results.multimodal,
                    ...selectedMultimodalOption,
                    segments: selectedMultimodalOption.segments,
                    guide: selectedMultimodalOption.guide,
                    cost: selectedMultimodalOption.cost,
                    time: selectedMultimodalOption.time,
                    distance: selectedMultimodalOption.distance,
                  } : results.multimodal
                }} />
              )}

              {/* Closed Transit Notification Banner */}
              {selectedData && (!selectedData.available || selectedData.operational === false || selectedData.service_status === "closed") && (
                <div style={{
                  marginTop: 20,
                  background: "rgba(239, 68, 68, 0.1)",
                  border: "1.5px solid rgba(239, 68, 68, 0.35)",
                  borderRadius: 16,
                  padding: "18px 22px",
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 14
                }}>
                  <div style={{ fontSize: 24 }}>🌙</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 16, fontWeight: 800, color: "#f87171" }}>
                      {MC[selected]?.label || (selected ? selected.toUpperCase() : "TRANSIT")} Closed at Selected Departure Time
                    </div>
                    <div style={{ fontSize: 13, color: C.muted, marginTop: 4, lineHeight: 1.4 }}>
                      {selectedData.error || selectedData.message || "Transit services are non-operational at selected departure hours (05:00 AM – 11:30 PM)."}
                    </div>
                    {selectedData.next_service && (
                      <div style={{ marginTop: 8, display: "inline-block", background: "rgba(16, 185, 129, 0.15)", border: "1px solid rgba(16, 185, 129, 0.3)", borderRadius: 8, padding: "4px 10px", fontSize: 12, fontWeight: 700, color: "#10b981" }}>
                        🌅 Next scheduled service resumes at {selectedData.next_service}
                      </div>
                    )}
                    <div style={{ fontSize: 12, color: C.muted, marginTop: 8 }}>
                      💡 Tip: Choose <strong>Cab / Auto</strong> (Ola, Uber, Rapido, Namma Yatri) or <strong>Own Vehicle</strong> for 24/7 late-night commute.
                    </div>
                  </div>
                </div>
              )}

              {/* CTA for Cards View */}
              {!modeDetailPage && selectedData?.available && selectedData?.operational !== false && (
                <div style={{ marginTop: 20, background: `linear-gradient(135deg, ${(MC[selected]?.color || C.accent)}18, ${(MC[selected]?.color || C.accent)}06)`, border: `1.5px solid ${(MC[selected]?.color || C.accent)}44`, borderRadius: 16, padding: "18px 22px", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
                  <div>
                    <div style={{ fontSize: 12, color: C.muted }}>You selected</div>
                    <div style={{ fontSize: 18, fontWeight: 900 }}>{MC[selected]?.label || selected || "Selected Option"}</div>
                    <div style={{ fontSize: 13, color: MC[selected]?.color || C.accent, marginTop: 2 }}>
                      {selectedData.time} min · ₹{selectedData.cost} · {selectedData.transfers} transfer(s) · {selectedData.distance} km
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                    {saveSuccessMsg && (
                      <span style={{ fontSize: 12, color: C.green, fontWeight: 700 }}>
                        {saveSuccessMsg}
                      </span>
                    )}
                    <button
                      onClick={() => {
                        let rideType = selected === "metro" ? "METRO" : "BUS";
                        let busNo = selectedData?.all_direct && selectedData.all_direct.length > 0 ? selectedData.all_direct[0] : (selectedData?.segments?.[0]?.route || "500C");
                        let line = selected === "metro" ? (selectedData?.line || selectedData?.segments?.find(s => s.type === "metro")?.route || "Purple Line") : undefined;
                        handleOpenRideMode({ type: rideType, busNumber: busNo, line: line });
                      }}
                      style={{
                        background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                        border: "none",
                        borderRadius: 10,
                        padding: "10px 16px",
                        color: "white",
                        fontSize: 12.5,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 6,
                        boxShadow: "0 4px 12px rgba(124, 58, 237, 0.3)"
                      }}
                    >
                      <span>🚀</span> Ride Mode
                    </button>
                    <button onClick={handleStartNavigation} style={{ background: MC[selected]?.color || C.accent, border: "none", borderRadius: 10, padding: "10px 22px", color: "white", fontSize: 13, fontWeight: 700, cursor: "pointer", fontFamily: "inherit", boxShadow: `0 4px 20px ${(MC[selected]?.color || C.accent)}44`, display: "flex", alignItems: "center", gap: 6 }}>
                      <Ic n="share" s={14} c="white" /> Start Navigation
                    </button>
                    <button onClick={handleSaveJourney} disabled={saving} style={{ background: "none", border: `1px solid ${C.border2}`, borderRadius: 10, padding: "10px 16px", color: C.muted, fontSize: 12, cursor: saving ? "wait" : "pointer", fontFamily: "inherit", display: "flex", alignItems: "center", gap: 5 }}>
                      <Ic n="save" s={13} c={C.muted} /> {saving ? "Saving..." : "Save"}
                    </button>
                    <button
                      onClick={() => { refreshCalendar(); setPage("calendar"); window.scrollTo({ top: 0, behavior: "smooth" }); }}
                      style={{
                        background: "rgba(245, 158, 11, 0.14)",
                        border: "1px solid rgba(245, 158, 11, 0.45)",
                        borderRadius: 10,
                        padding: "10px 14px",
                        color: "#f59e0b",
                        fontSize: 12,
                        fontWeight: 800,
                        cursor: "pointer",
                        fontFamily: "inherit",
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                      }}
                    >
                      📅 Schedule Note
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Right: Map + Guide (Half Screen on desktop, natural stack on mobile) */}
            <div style={{
              position: isMobile ? "static" : "sticky",
              top: 72,
              display: "flex",
              flexDirection: "column",
              gap: 12,
              height: isMobile ? "auto" : "calc(100vh - 90px)",
              maxHeight: isMobile ? "none" : "calc(100vh - 90px)",
              minWidth: 0,
              width: "100%",
              marginTop: isMobile ? 16 : 0
            }}>
              {selectedData?.available && (
                <div style={{
                  display: "flex",
                  background: C.surface,
                  border: `1px solid ${C.border}`,
                  borderRadius: 12,
                  padding: 3,
                  gap: 4,
                  flexShrink: 0
                }}>
                  <button onClick={() => setMapView("gmap")} style={{
                    flex: 1, background: mapView === "gmap" ? C.card : "transparent",
                    border: "none", borderRadius: 9, color: mapView === "gmap" ? C.accent : C.muted,
                    padding: "7px 0", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                    boxShadow: mapView === "gmap" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
                    transition: "all 0.2s"
                  }}>🗺️ Google Map</button>
                  <button onClick={() => setMapView("linear")} style={{
                    flex: 1, background: mapView === "linear" ? C.card : "transparent",
                    border: "none", borderRadius: 9, color: mapView === "linear" ? C.accent : C.muted,
                    padding: "7px 0", fontSize: 12, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                    boxShadow: mapView === "linear" ? "0 2px 8px rgba(0,0,0,0.06)" : "none",
                    transition: "all 0.2s"
                  }}>🛤️ Linear Route Map</button>
                </div>
              )}

              {/* Map View Box (Top 46% on desktop, 280px on mobile) */}
              <div className="journey-glow-card" style={{
                flex: isMobile ? "none" : (selectedData?.available ? "1 1 46%" : "1"),
                height: isMobile ? 280 : (selectedData?.available ? "calc(46% - 14px)" : "calc(100vh - 150px)"),
                minHeight: isMobile ? 240 : 0,
                borderRadius: 18,
                overflow: "hidden",
                border: `1.5px solid ${(MC[selected]?.color || C.accent)}44`,
                boxShadow: `0 8px 28px ${(MC[selected]?.color || C.accent)}14, 0 4px 20px rgba(0,0,0,0.06)`,
                position: "relative"
              }}>
                {mapView === "linear" && selectedData ? (
                  <div style={{ height: "100%", overflowY: "auto", background: C.card, padding: 14 }}>
                    <LinearRouteMap segments={selectedData?.segments} activeMode={selected} />
                  </div>
                ) : (
                  <GoogleMap
                    key="compare-map"
                    src={src}
                    dst={dst}
                    segments={selectedData?.segments}
                    activeMode={selected}
                    guide={selectedData?.guide}
                    activeSegmentIndex={isNavigating ? activeStepIndex : activeSegmentIndex}
                    setActiveSegmentIndex={setActiveSegmentIndex}
                    useOsm={useOsm}
                    setUseOsm={setUseOsm}
                    isNavigating={isNavigating}
                    currentGpsCoords={currentGpsCoords}
                    gpsHeading={gpsHeading}
                    mapStyle={mapStyle}
                    liveBuses={selected === "bmtc" ? (liveBusData?.live_buses || selectedData?.live_tracking?.live_buses || []) : []}
                    nearestBus={selected === "bmtc" ? (liveBusData?.nearest_approaching_bus || selectedData?.live_tracking?.nearest_approaching_bus || null) : null}
                    showLiveBuses={showLiveBusesOnMap}
                    onToggleLiveBuses={() => setShowLiveBusesOnMap(v => !v)}
                    onTurnStepsLoaded={handleTurnStepsLoaded}
                  />
                )}
              </div>

              {/* Systematic Separated UI Hub: Travel Guide | Live Navigation | Bus Tracking | Walking Directions */}
              {selectedData?.available && (
                <PremiumJourneyHub
                  activeTab={hubTab}
                  setActiveTab={setHubTab}
                  selectedMode={selected}
                  selectedData={selectedData}
                  src={src}
                  dst={dst}
                  liveBusData={liveBusData}
                  isNavigating={isNavigating}
                  activeSegmentIndex={activeSegmentIndex}
                  setActiveSegmentIndex={setActiveSegmentIndex}
                  activeStepIndex={activeStepIndex}
                  setActiveStepIndex={setActiveStepIndex}
                  turnStepsBySeg={turnStepsBySeg}
                  activeTurnIdx={activeTurnIdx}
                  setActiveTurnIdx={setActiveTurnIdx}
                  distToNextTurnM={distToNextTurnM}
                  gpsAccuracy={gpsAccuracy}
                  onStartNavigation={handleStartNavigation}
                  onStopNavigation={handleStopNavigation}
                  onOpenRideMode={handleOpenRideMode}
                  onQuickSwitchBus={handleSelectBus}
                  setMapView={setMapView}
                  gpsSpeed={gpsSpeed}
                  gpsHeading={gpsHeading}
                  themeColors={C}
                  modeColors={MC}
                  isMobile={isMobile}
                  renderTravelGuide={() => (
                    <TravelGuide
                      guide={selectedData.guide}
                      color={MC[selected]?.color || C.accent}
                      activeSegmentIndex={activeSegmentIndex}
                      setActiveSegmentIndex={setActiveSegmentIndex}
                      segments={selectedData?.segments}
                      setMapView={setMapView}
                    />
                  )}
                />
              )}
            </div>
          </div>
        )
      )}
        </main>
      </div>
      {/* Bicycle Commute Offer Modal */}
      {showBicycleOffer && bicycleOfferRoute && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(30, 27, 36, 0.45)",
          backdropFilter: "blur(5px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          animation: "fadeIn 0.25s ease-out"
        }}>
          <div style={{
            background: "#ffffff",
            borderRadius: 24,
            padding: 28,
            maxWidth: 420,
            width: "90%",
            boxShadow: "rgba(6, 182, 212, 0.16) 0 20px 50px",
            border: "1px solid #f1f1f5",
            textAlign: "center"
          }}>
            <div style={{ fontSize: 44, marginBottom: 16 }}>🚲</div>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: "#1e1b24", margin: "0 0 8px 0" }}>Short Commute Detected!</h3>
            <p style={{ fontSize: 13, color: C.muted, margin: "0 0 20px 0", lineHeight: "1.5" }}>
              The journey from <strong>{bicycleOfferRoute.source}</strong> to <strong>{bicycleOfferRoute.destination}</strong> is only <strong>{bicycleOfferRoute.distance} km</strong> with no transfers. Would you like to travel by Bicycle instead? It's healthy, eco-friendly, and cost-free!
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={handleAcceptBicycleOffer}
                style={{
                  flex: 1,
                  background: "linear-gradient(135deg, #06b6d4, #0891b2)",
                  color: "white",
                  border: "none",
                  borderRadius: 14,
                  padding: "12px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit"
                }}
              >
                Yes, show cycling directions
              </button>
              <button
                onClick={() => setShowBicycleOffer(false)}
                style={{
                  flex: 1,
                  background: "#ffffff",
                  color: C.muted,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 14,
                  padding: "12px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit"
                }}
              >
                No, thanks
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Short Distance Walk Offer Modal */}
      {showWalkOffer && walkOfferRoute && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(30, 27, 36, 0.45)",
          backdropFilter: "blur(5px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          animation: "fadeIn 0.25s ease-out"
        }}>
          <div style={{
            background: "#ffffff",
            borderRadius: 24,
            padding: 28,
            maxWidth: 420,
            width: "90%",
            boxShadow: "rgba(107, 122, 153, 0.16) 0 20px 50px",
            border: "1px solid #f1f1f5",
            textAlign: "center"
          }}>
            <div style={{ fontSize: 44, marginBottom: 16 }}>🚶</div>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: "#1e1b24", margin: "0 0 8px 0" }}>Short Distance Commute</h3>
            <p style={{ fontSize: 13, color: C.muted, margin: "0 0 20px 0", lineHeight: "1.5" }}>
              The journey from <strong>{formatPlaceName(walkOfferRoute.source, "Origin")}</strong> to <strong>{formatPlaceName(walkOfferRoute.destination, "Destination")}</strong> is only <strong>{walkOfferRoute.distance} km</strong>.
              <br/><br/>
              The distance is short. Walking is shown in your results — would you like step-by-step walking directions?
            </p>
            <div style={{ display: "flex", gap: 12 }}>
              <button
                onClick={handleAcceptWalkOffer}
                style={{
                  flex: 1,
                  background: "linear-gradient(135deg, #6b7a99, #4a5568)",
                  color: "white",
                  border: "none",
                  borderRadius: 14,
                  padding: "12px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit"
                }}
              >
                Yes, show walking directions
              </button>
              <button
                onClick={() => setShowWalkOffer(false)}
                style={{
                  flex: 1,
                  background: "#ffffff",
                  color: C.muted,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 14,
                  padding: "12px",
                  fontSize: 13,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit"
                }}
              >
                No, see other options
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Transit Delay Walk vs Cab Offer Modal */}
      {showTransitDelayOffer && transitDelayOfferRoute && (
        <div style={{
          position: "fixed",
          top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(30, 27, 36, 0.45)",
          backdropFilter: "blur(5px)",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 9999,
          animation: "fadeIn 0.25s ease-out"
        }}>
          <div style={{
            background: "#ffffff",
            borderRadius: 24,
            padding: 28,
            maxWidth: 440,
            width: "90%",
            boxShadow: "rgba(245, 158, 11, 0.16) 0 20px 50px",
            border: "1px solid #f1f1f5",
            textAlign: "center"
          }}>
            <div style={{ fontSize: 44, marginBottom: 16 }}>⏳</div>
            <h3 style={{ fontSize: 18, fontWeight: 900, color: "#1e1b24", margin: "0 0 8px 0" }}>Delayed Transit Commute</h3>
            <p style={{ fontSize: 13, color: C.muted, margin: "0 0 20px 0", lineHeight: "1.5" }}>
              The journey is <strong>{transitDelayOfferRoute.distance} km</strong>.
              <br/><br/>
              Bus/metro waiting or arrival time may be long ({transitDelayOfferRoute.waitTime ? `${transitDelayOfferRoute.waitTime} min` : "unknown"}).
              Do you want to walk or take a cab?
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <div style={{ display: "flex", gap: 12 }}>
                <button
                  onClick={() => handleAcceptTransitDelayOffer("walk")}
                  style={{
                    flex: 1,
                    background: "linear-gradient(135deg, #6b7a99, #4a5568)",
                    color: "white",
                    border: "none",
                    borderRadius: 14,
                    padding: "12px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  🚶 Walk instead
                </button>
                <button
                  onClick={() => handleAcceptTransitDelayOffer("cab")}
                  style={{
                    flex: 1,
                    background: "linear-gradient(135deg, #f59e0b, #d97706)",
                    color: "white",
                    border: "none",
                    borderRadius: 14,
                    padding: "12px",
                    fontSize: 13,
                    fontWeight: 700,
                    cursor: "pointer",
                    fontFamily: "inherit"
                  }}
                >
                  🚖 Take a Cab
                </button>
              </div>
              <button
                onClick={() => setShowTransitDelayOffer(false)}
                style={{
                  background: "#ffffff",
                  color: C.muted,
                  border: `1.5px solid ${C.border2}`,
                  borderRadius: 14,
                  padding: "10px",
                  fontSize: 12,
                  fontWeight: 700,
                  cursor: "pointer",
                  fontFamily: "inherit"
                }}
              >
                No, keep transit
              </button>
            </div>
          </div>
        </div>
      )}

      {showFareCalc && (
        <FareCalculatorModal
          results={results}
          src={src}
          dst={dst}
          stops={stops}
          onClose={() => setShowFareCalc(false)}
          triggerSearch={triggerSearch}
          loading={loading}
          isMobile={isMobile}
        />
      )}

      {showStopsInfo && (
        <StopsInfoModal
          stops={stops}
          onClose={() => setShowStopsInfo(false)}
          isMobile={isMobile}
        />
      )}

      {showWeatherModal && (
        <WeatherReportModal
          stops={stops}
          sourceName={src}
          destName={dst}
          onClose={() => setShowWeatherModal(false)}
          isMobile={isMobile}
        />
      )}

      <FeaturesModal
        isOpen={showFeaturesModal}
        onClose={() => setShowFeaturesModal(false)}
        onOpenTimetable={() => {
          setPage("timetable");
          setShowFeaturesModal(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenRouteLookup={() => {
          setPage("route_lookup");
          setShowFeaturesModal(false);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onOpenStopsInfo={() => setShowStopsInfo(true)}
        onOpenFareCalc={() => setShowFareCalc(true)}
        onOpenWeather={() => setShowWeatherModal(true)}
        isMobile={isMobile}
      />

      <ChatbotWidget
        triggerSearch={triggerSearch}
        setSelected={setSelected}
        setSrc={setSrc}
        setDst={setDst}
        src={src}
        token={token}
        setPassengers={setPassengers}
        onNavigateFeature={(action) => {
          if (!action) return;
          if (action.type === "open_page") {
            if (action.page === "calendar") {
              refreshCalendar();
              setPage("calendar");
            } else if (action.page === "dashboard") {
              setPage("dashboard");
              if (action.tab === "glovebox") {
                setDashView("digital_glovebox");
                setGloveboxOpen(true);
              } else {
                setDashView("home");
              }
            } else if (action.page) {
              setPage(action.page);
            }
            window.scrollTo({ top: 0, behavior: "smooth" });
          } else if (action.type === "open_modal") {
            if (action.modal === "fare_calc") setShowFareCalc(true);
          } else if (action.type === "plan_route" && action.source && action.destination) {
            if (action.passengers) setPassengers(action.passengers);
            triggerSearch(action.source, action.destination, null, null, action.passengers || 1).then(() => {
              if (action.mode) setSelected(action.mode);
            });
          }
        }}
        isMobile={isMobile}
      />

      <RideModeModal
        isOpen={showRideModeModal}
        onClose={() => setShowRideModeModal(false)}
        initialData={rideModeInitialData}
      />

      <SmartSuggestionToast
        notifications={activePopupInsights}
        onApply={handleApplyPartnerInsight}
        onDismiss={(id) => setDismissedInsightIds((prev) => (prev.includes(id) ? prev : [...prev, id]))}
        onDismissAll={() => setDismissedInsightIds((partnerInsights || []).map((i) => i.id))}
        onOpenDrawer={() => setShowSmartSuggestionsModal(true)}
        themeColors={C}
        isMobile={isMobile}
      />

      <SmartSuggestionsModal
        isOpen={showSmartSuggestionsModal}
        onClose={() => setShowSmartSuggestionsModal(false)}
        insights={partnerInsights}
        selected={selected}
        onApply={handleApplyPartnerInsight}
        src={src}
        dst={dst}
        themeColors={C}
        isMobile={isMobile}
      />

      {/* Due Scheduled Ride Reminder Toast (Today / Tomorrow uncompleted notes) */}
      {(() => {
        const dueList = (calendarData?.due_reminders || []).filter((r) => !dismissedReminderIds.includes(r.id));
        if (!dueList.length || page === "calendar") return null;
        const firstDue = dueList[0];
        const todayIso = getLocalIsoDate();
        const isDueToday = firstDue.ride_date === todayIso;
        return (
          <div
            style={{
              position: "fixed",
              bottom: isMobile ? 76 : 20,
              left: isMobile ? 12 : 24,
              zIndex: 9400,
              width: isMobile ? "calc(100vw - 24px)" : 360,
              borderRadius: 16,
              padding: "12px 14px",
              background: C.card === "#ffffff" ? "rgba(255,255,255,0.97)" : "rgba(15, 19, 34, 0.96)",
              border: "1.5px solid rgba(245, 158, 11, 0.55)",
              boxShadow: "0 0 24px rgba(245, 158, 11, 0.25), 0 12px 30px rgba(0,0,0,0.28)",
              backdropFilter: "blur(12px)",
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 10.5, fontWeight: 900, color: "#f59e0b", letterSpacing: "0.05em" }}>
                🔔 {isDueToday ? "RIDE REMINDER TODAY" : "UPCOMING RIDE TOMORROW"}{firstDue.ride_time ? ` · ${firstDue.ride_time}` : ""}
              </span>
              <button
                onClick={() => setDismissedReminderIds((prev) => [...prev, firstDue.id])}
                style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 13 }}
              >
                ✕
              </button>
            </div>
            <div style={{ fontSize: 13, fontWeight: 800, color: C.text, marginTop: 4 }}>{firstDue.note}</div>
            {(firstDue.from_stop || firstDue.to_stop) && (
              <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                {formatPlaceName(firstDue.from_stop, "Origin")} → {formatPlaceName(firstDue.to_stop, "Destination")}
              </div>
            )}
            <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
              <button
                onClick={() => { refreshCalendar(); setPage("calendar"); }}
                style={{
                  background: "rgba(245, 158, 11, 0.16)",
                  color: "#f59e0b",
                  border: "1px solid rgba(245, 158, 11, 0.45)",
                  borderRadius: 8,
                  padding: "4px 10px",
                  fontSize: 11,
                  fontWeight: 800,
                  cursor: "pointer",
                  fontFamily: "inherit",
                }}
              >
                📅 Open Calendar
              </button>
              {firstDue.from_stop && firstDue.to_stop && (
                <button
                  onClick={() => {
                    setSrc(firstDue.from_stop);
                    setDst(firstDue.to_stop);
                    triggerSearch(firstDue.from_stop, firstDue.to_stop);
                  }}
                  style={{
                    background: "linear-gradient(135deg, #7c3aed, #6d28d9)",
                    color: "#ffffff",
                    border: "none",
                    borderRadius: 8,
                    padding: "4px 10px",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                    fontFamily: "inherit",
                  }}
                >
                  Plan Ride →
                </button>
              )}
            </div>
          </div>
        );
      })()}

      {/* SETTINGS MODAL */}
      {showSettings && (
        <div style={{
          position: "fixed", top: 0, left: 0, right: 0, bottom: 0,
          background: "rgba(8, 9, 15, 0.75)", backdropFilter: "blur(8px)",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 1000
        }} onClick={() => setShowSettings(false)}>
          <div style={{
            background: C.surface, border: `1px solid ${C.border}`,
            borderRadius: 20, width: 440, padding: 28,
            boxShadow: "0 20px 40px rgba(0,0,0,0.5)",
            display: "flex", flexDirection: "column", gap: 20
          }} onClick={(e) => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <div style={{ fontWeight: 800, fontSize: 16, color: C.text }}>App Settings</div>
              <button onClick={() => setShowSettings(false)} style={{ background: "none", border: "none", color: C.muted, cursor: "pointer", fontSize: 16 }}>✕</button>
            </div>
            
            {/* Theme Settings */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em" }}>APP INTERFACE THEME</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <button
                  onClick={() => {
                    setThemeMode("light");
                    localStorage.setItem("theme_mode", "light");
                  }}
                  style={{
                    padding: "10px 0", borderRadius: 10, border: `1.5px solid ${themeMode === "light" ? C.accent : C.border2}`,
                    background: themeMode === "light" ? C.accent + "15" : C.card,
                    color: themeMode === "light" ? C.accent : C.text,
                    fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit"
                  }}
                >
                  ☀️ Light Mode
                </button>
                <button
                  onClick={() => {
                    setThemeMode("dark");
                    localStorage.setItem("theme_mode", "dark");
                  }}
                  style={{
                    padding: "10px 0", borderRadius: 10, border: `1.5px solid ${themeMode === "dark" ? C.accent : C.border2}`,
                    background: themeMode === "dark" ? C.accent + "15" : C.card,
                    color: themeMode === "dark" ? C.accent : C.text,
                    fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit"
                  }}
                >
                  🌑 Dark Mode
                </button>
              </div>
            </div>

            {/* Map Styles Settings */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em" }}>MAP STYLE THEME</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                {[
                  { k: "dark", label: "🌑 Dark Mode Map" },
                  { k: "light", label: "☀️ Light Mode Map" },
                  { k: "satellite", label: "🛰️ Satellite View" },
                  { k: "terrain", label: "⛰️ Terrain View" }
                ].map(theme => (
                  <button
                    key={theme.k}
                    onClick={() => {
                      setMapStyle(theme.k);
                      localStorage.setItem("map_style", theme.k);
                    }}
                    style={{
                      padding: "10px 0", borderRadius: 10, border: `1.5px solid ${mapStyle === theme.k ? C.accent : C.border2}`,
                      background: mapStyle === theme.k ? C.accent + "15" : C.card,
                      color: mapStyle === theme.k ? C.accent : C.text,
                      fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit"
                    }}
                  >
                    {theme.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Map Provider Settings */}
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              <label style={{ fontSize: 11, fontWeight: 700, color: C.muted, letterSpacing: "0.05em" }}>MAP ENGINE PROVIDER</label>
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8 }}>
                <button
                  onClick={() => {
                    setUseOsm(false);
                    localStorage.setItem("force_osm", "false");
                  }}
                  style={{
                    padding: "10px 0", borderRadius: 10, border: `1.5px solid ${!useOsm ? C.accent : C.border2}`,
                    background: !useOsm ? C.accent + "15" : C.card,
                    color: !useOsm ? C.accent : C.text,
                    fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit"
                  }}
                >
                  🗺️ Google Maps
                </button>
                <button
                  onClick={() => {
                    setUseOsm(true);
                    localStorage.setItem("force_osm", "true");
                  }}
                  style={{
                    padding: "10px 0", borderRadius: 10, border: `1.5px solid ${useOsm ? C.accent : C.border2}`,
                    background: useOsm ? C.accent + "15" : C.card,
                    color: useOsm ? C.accent : C.text,
                    fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: "inherit"
                  }}
                >
                  🗺️ OpenStreetMap
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {showFareCalc && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ maxWidth: 850, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
            <FareCalculatorPanel onClose={() => setShowFareCalc(false)} stops={stops} src={src} dst={dst} />
          </div>
        </div>
      )}

      {showStopsInfo && (
        <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", backdropFilter: "blur(4px)", zIndex: 10000, display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
          <div style={{ maxWidth: 850, width: "100%", maxHeight: "90vh", overflowY: "auto" }}>
            <StopsInfoPanel onClose={() => setShowStopsInfo(false)} stops={stops} />
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation Bar */}
      {isMobile && (
        <nav style={{
          position: "fixed",
          bottom: 0,
          left: 0,
          right: 0,
          minHeight: 64,
          height: "calc(62px + env(safe-area-inset-bottom, 0px))",
          background: C.card,
          borderTop: `1px solid ${C.border}`,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-around",
          zIndex: 900,
          padding: "4px 8px env(safe-area-inset-bottom, 6px)",
          boxShadow: "0 -4px 16px rgba(0, 0, 0, 0.12)"
        }}>
          {[
            { id: "dashboard", label: "Home", icon: "home", action: () => { setPage("dashboard"); setDashView("home"); } },
            { id: "plan", label: "Plan", icon: "mappin", action: handleGoToPlan },
            { id: "ride_mode", label: "Ride Mode", icon: "bus", special: true, action: () => handleOpenRideMode() },
            { id: "features", label: "Features", icon: "grid", action: () => setShowFeaturesModal(true) },
            { id: "menu", label: "Menu", icon: "menu", action: () => setMobileSidebarOpen(true) },
          ].map(tab => {
            const isTabActive = (tab.id === "dashboard" && page === "dashboard") || 
                                (tab.id === "plan" && page === "plan") ||
                                (tab.id === "features" && (showFeaturesModal || page === "timetable" || page === "route_lookup"));
            
            if (tab.special) {
              return (
                <button
                  key={tab.id}
                  onClick={tab.action}
                  style={{
                    background: "linear-gradient(135deg, #7c3aed 0%, #ec4899 100%)",
                    border: "none",
                    borderRadius: 16,
                    padding: "6px 14px",
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                    color: "#ffffff",
                    transform: "translateY(-6px)",
                    boxShadow: "0 6px 16px rgba(124, 58, 237, 0.4)",
                    fontFamily: "inherit"
                  }}
                >
                  <span style={{ fontSize: 16 }}>🚌</span>
                  <span style={{ fontSize: 9.5, fontWeight: 800, marginTop: 1 }}>Ride Mode</span>
                </button>
              );
            }

            return (
              <button
                key={tab.id}
                onClick={tab.action}
                style={{
                  background: "none",
                  border: "none",
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  color: isTabActive ? C.accent : C.muted,
                  padding: "4px 10px",
                  fontFamily: "inherit",
                  transition: "all 0.15s ease"
                }}
              >
                <Ic n={tab.icon} s={18} c={isTabActive ? C.accent : C.muted} sw={2.2} />
                <span style={{ fontSize: 10, fontWeight: isTabActive ? 800 : 600, marginTop: 3 }}>
                  {tab.label}
                </span>
              </button>
            );
          })}
        </nav>
      )}

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        @keyframes livePulse {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(1.25); }
        }
        @keyframes bounce {
          0%, 80%, 100% { transform: scale(0); }
          40% { transform: scale(1.0); }
        }
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(10px) scale(0.95); }
          to { opacity: 1; transform: none; }
        }
        * { box-sizing: border-box; }
        input::placeholder { color: #94a3b8; }
        input[type="time"]::-webkit-calendar-picker-indicator { opacity: 0.6; }
        select { -webkit-appearance: none; -moz-appearance: none; appearance: none; background-repeat: no-repeat; background-position: right 10px center; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 4px; }
      `}</style>
    </div>
  );
}

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error("BengaluruGo ErrorBoundary caught an error:", error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#0c0e14",
          color: "#f8fafc",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
          textAlign: "center"
        }}>
          <div style={{ fontSize: 48, marginBottom: 16 }}>🧭</div>
          <h2 style={{ fontSize: 20, fontWeight: 800, margin: "0 0 8px 0" }}>BengaluruGo Encountered an Issue</h2>
          <p style={{ fontSize: 13, color: "#94a3b8", maxWidth: 400, margin: "0 0 20px 0", lineHeight: 1.5 }}>
            {this.state.error?.message || "An unexpected error occurred while rendering the journey view."}
          </p>
          <div style={{ display: "flex", gap: 12 }}>
            <button
              onClick={() => { this.setState({ hasError: false }); window.location.reload(); }}
              style={{
                background: "linear-gradient(135deg, #7c3aed 0%, #9333ea 100%)",
                border: "none",
                borderRadius: 12,
                color: "white",
                padding: "10px 20px",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Reload Page
            </button>
            <button
              onClick={() => { this.setState({ hasError: false }); window.location.href = "/"; }}
              style={{
                background: "rgba(255,255,255,0.08)",
                border: "1px solid rgba(255,255,255,0.15)",
                borderRadius: 12,
                color: "#cbd5e1",
                padding: "10px 20px",
                fontSize: 13,
                fontWeight: 700,
                cursor: "pointer"
              }}
            >
              Return to Home
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
