using UnrealBuildTool;
public class NatuLabEditorTarget : TargetRules {
 public NatuLabEditorTarget(TargetInfo target) : base(target) {
 Type = TargetType.Editor;
 DefaultBuildSettings = BuildSettingsVersion.Latest;
 ExtraModuleNames.Add("NatuLab");
 }
}
