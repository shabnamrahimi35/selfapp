import {
  Image,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import Svg, { Path } from "react-native-svg";

const GREEN = "#10b981";
const HALO = "rgba(220,238,253,0.92)";
const HEADER_H = 250; // ارتفاع بخش سبز تا شروع انحنا
const HALO_SHIFT = 32; // فاصله‌ی هاله‌ی آبی روشن زیر بخش سبز

type Props = {
  title: string;
  subtitle: string;
  curve?: number; // میزان برآمدگی انحنای پایین هدر
};

export default function AuthHeader({ title, subtitle, curve = 44 }: Props) {
  const { width } = useWindowDimensions();
  const haloBottom = HEADER_H + HALO_SHIFT;
  const totalHeight = haloBottom + curve;

  // یک مستطیل که پایینش نیم‌بیضی است (عرض بیضی = عرض صفحه)
  const shape = (flatBottom: number) =>
    `M0 0 H${width} V${flatBottom} A${width / 2} ${curve} 0 0 1 0 ${flatBottom} Z`;

  return (
    <View style={{ width, height: totalHeight }}>
      <Svg width={width} height={totalHeight} style={StyleSheet.absoluteFill}>
        <Path d={shape(haloBottom)} fill={HALO} />
        <Path d={shape(HEADER_H)} fill={GREEN} />
      </Svg>

      <View style={styles.content}>
        <View style={styles.logoCircle}>
          <Image
            source={require("../../assets/images/logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.subtitle}>{subtitle}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  content: {
    ...StyleSheet.absoluteFillObject,
    alignItems: "center",
    paddingTop: 33,
  },
  logoCircle: {
    width: 120,
    height: 120,
    borderRadius: 60,
    backgroundColor: "#fff",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  logo: { width: "85%", height: "85%" },
  title: {
    fontSize: 21,
    fontWeight: "500",
    color: "#000",
    marginTop: 12,
  },
  subtitle: {
    fontSize: 17,
    fontWeight: "400",
    color: "#000",
    marginTop: 6,
  },
});
