using UnrealBuildTool;
public class NatuLab : ModuleRules {
 public NatuLab(ReadOnlyTargetRules target) : base(target) {
 PCHUsage = PCHUsageMode.UseExplicitOrSharedPCHs;
 PublicDependencyModuleNames.AddRange(new[]{"HairStrandsCore","Niagara"});
 PublicDependencyModuleNames.AddRange(new[]{"Core","CoreUObject","Engine","InputCore","ProceduralMeshComponent","ChaosCloth","ClothingSystemRuntimeCommon","ClothingSystemRuntimeInterface","Chaos","PhysicsCore"});
 }
}
