using UnrealBuildTool;
public class NatuLabTarget : TargetRules {
 public NatuLabTarget(TargetInfo target) : base(target) {
 Type = TargetType.Game;
 DefaultBuildSettings = BuildSettingsVersion.Latest;
 ExtraModuleNames.Add("NatuLab");
 }
}
