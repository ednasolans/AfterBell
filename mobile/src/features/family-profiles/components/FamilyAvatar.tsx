import { Image } from "expo-image";
import { StyleSheet, View } from "react-native";

import {
  AVATAR_BACKGROUND_SWATCHES,
  AVATAR_HAIR_SHAPES,
  AVATAR_HAIR_SWATCHES,
  AVATAR_SKIN_SWATCHES,
  AVATAR_SHIRT_SWATCHES,
} from "../avatars";
import type {
  AvatarBackground,
  AvatarHairColor,
  AvatarHairstyle,
  AvatarSkinTone,
  AvatarShirtColor,
} from "../types";

type Props = Readonly<{
  hairstyle: AvatarHairstyle;
  hairColor: AvatarHairColor;
  background: AvatarBackground;
  skinTone: AvatarSkinTone;
  shirtColor: AvatarShirtColor;
  photo?: string | null;
  size: number;
}>;

export function FamilyAvatar({
  hairstyle,
  hairColor,
  background,
  skinTone,
  shirtColor,
  photo,
  size,
}: Props) {
  const scale = size / 100;
  const skin = AVATAR_SKIN_SWATCHES[skinTone].color;
  const hair = AVATAR_HAIR_SWATCHES[hairColor].color;
  const shape = AVATAR_HAIR_SHAPES[hairstyle];

  function layer(
    color: string,
    [x, y, width, height, radius, rotation = 0]: readonly [
      number,
      number,
      number,
      number,
      number,
      number?,
    ],
    key?: number,
  ) {
    return (
      <View
        key={key}
        style={{
          position: "absolute",
          left: x * scale,
          top: y * scale,
          width: width * scale,
          height: height * scale,
          borderRadius: radius * scale,
          backgroundColor: color,
          transform: [{ rotate: `${rotation}deg` }],
        }}
      />
    );
  }

  return (
    <View
      accessible={false}
      style={{
        width: size,
        height: size,
        borderRadius: size * 0.32,
        overflow: "hidden",
        backgroundColor: AVATAR_BACKGROUND_SWATCHES[background].color,
      }}
    >
      {shape.back.map((piece) => layer(hair, piece, piece[0] * 100 + piece[1]))}
      {layer(AVATAR_SHIRT_SWATCHES[shirtColor].color, [17, 77, 66, 42, 24])}
      {layer(skin, [42, 68, 16, 19, 8])}
      {layer(skin, [22, 45, 11, 16, 6])}
      {layer(skin, [67, 45, 11, 16, 6])}
      {layer(skin, [27, 24, 46, 52, 24])}
      {shape.front.map((piece) =>
        layer(hair, piece, piece[0] * 100 + piece[1]),
      )}
      {layer("#2B2228", [36, 49, 4, 5, 2])}
      {layer("#2B2228", [60, 49, 4, 5, 2])}
      <View
        style={{
          position: "absolute",
          left: 41 * scale,
          top: 60 * scale,
          width: 18 * scale,
          height: 7 * scale,
          borderColor: "#633F3D",
          borderBottomWidth: 2.2 * scale,
          borderLeftWidth: 2.2 * scale,
          borderRightWidth: 2.2 * scale,
          borderBottomLeftRadius: 9 * scale,
          borderBottomRightRadius: 9 * scale,
        }}
      />
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={StyleSheet.absoluteFill}
          cachePolicy="none"
        />
      ) : null}
    </View>
  );
}
