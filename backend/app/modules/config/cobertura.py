"""Geometría de la cobertura: ¿el punto está dentro de la zona? ¿a cuántos km queda?

Es el "puerto" CoberturaRepository de la consigna: toda la lógica geoespacial
vive acá. Si algún día se migra a PostGIS, solo se reemplaza esta clase y
el Service y el Router no se enteran.
"""

import math

Punto = tuple[float, float]  # (lat, lng)
RADIO_TIERRA_KM = 6371.0088


class CoberturaRepository:
    @staticmethod
    def contiene(poligono: list[list[float]], punto: Punto) -> bool:
        """Ray casting: tira un rayo hacia la derecha y cuenta cuántos lados cruza.

        Si cruza una cantidad impar de lados, el punto está adentro.
        """
        lat, lng = punto
        adentro = False
        n = len(poligono)
        for i in range(n):
            lat_a, lng_a = poligono[i]
            lat_b, lng_b = poligono[(i + 1) % n]
            # ¿El lado (a, b) cruza la altura del punto?
            if (lat_a > lat) != (lat_b > lat):
                # Longitud donde el lado corta esa altura.
                lng_corte = (lng_b - lng_a) * (lat - lat_a) / (lat_b - lat_a) + lng_a
                if lng < lng_corte:
                    adentro = not adentro
        return adentro

    @staticmethod
    def distancia_km(a: Punto, b: Punto) -> float:
        """Distancia Haversine entre dos coordenadas, en kilómetros."""
        lat1, lng1, lat2, lng2 = map(math.radians, (*a, *b))
        d_lat = lat2 - lat1
        d_lng = lng2 - lng1
        h = math.sin(d_lat / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin(d_lng / 2) ** 2
        return 2 * RADIO_TIERRA_KM * math.asin(math.sqrt(h))
