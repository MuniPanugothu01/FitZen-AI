import { Text, View } from 'react-native';
import { Leaf } from 'lucide-react-native';
import { APP_NAME } from '@/src/constants/app';
import { colors } from '@/src/constants/colors';

export function BrandHeader() {
  return (
    <View className="flex-row items-center justify-center gap-2">
      <View className="h-9 w-9 items-center justify-center rounded-xl bg-mint">
        <Leaf size={20} color={colors.brand} strokeWidth={2.25} />
      </View>
      <Text className="font-semibold text-lg text-foreground tracking-tight">
        {APP_NAME}
      </Text>
    </View>
  );
}
