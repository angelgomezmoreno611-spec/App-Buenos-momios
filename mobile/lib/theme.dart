import 'package:flutter/material.dart';

/// Identidad "quiniela impresa": papel verde claro, tinta verde y tarjetas de árbitro.
const papel = Color(0xFFDDE9DF);
const boleto = Color(0xFFF7FBF7);
const tinta = Color(0xFF12291D);
const tintaSuave = Color(0xFF465C4F);
const linea = Color(0xFFB4C8B9);
const cancha = Color(0xFF0B6B3A);
const amarilla = Color(0xFFF2C230);
const roja = Color(0xFFB92B27);
const violeta = Color(0xFF4A3A8C);

/// Letra de marcador para títulos y cifras.
const marcador = 'BarlowCondensed';

const titulo = TextStyle(
  fontFamily: marcador,
  fontSize: 40,
  fontWeight: FontWeight.w700,
  height: 1.02,
  color: tinta,
);

final buenosMomiosTheme = ThemeData(
  useMaterial3: true,
  brightness: Brightness.light,
  fontFamily: 'Barlow',
  scaffoldBackgroundColor: papel,
  colorScheme: const ColorScheme.light(
    primary: cancha,
    onPrimary: boleto,
    secondary: cancha,
    secondaryContainer: Color(0xFFC3DBC9),
    onSecondaryContainer: tinta,
    surface: boleto,
    onSurface: tinta,
    onSurfaceVariant: tintaSuave,
    outline: tintaSuave,
    outlineVariant: linea,
    error: roja,
  ),
  inputDecorationTheme: const InputDecorationTheme(
    border: OutlineInputBorder(),
    filled: true,
    fillColor: boleto,
  ),
  cardTheme: const CardThemeData(
    color: boleto,
    elevation: 0,
    shape: RoundedRectangleBorder(
      borderRadius: BorderRadius.all(Radius.circular(4)),
    ),
  ),
  navigationBarTheme: const NavigationBarThemeData(
    backgroundColor: boleto,
    indicatorColor: Color(0xFFC3DBC9),
  ),
  filledButtonTheme: FilledButtonThemeData(
    style: FilledButton.styleFrom(
      minimumSize: const Size(0, 48),
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.all(Radius.circular(4)),
      ),
      textStyle: const TextStyle(
        fontFamily: 'Barlow',
        fontWeight: FontWeight.w700,
      ),
    ),
  ),
);
