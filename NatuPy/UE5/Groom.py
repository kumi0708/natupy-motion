"""Run in the Unreal Python commandlet with MetaHuman Creator Core Data installed."""
import unreal as ue

lib = ue.EditorAssetLibrary
source = "/MetaHumanCharacter/Optional/Grooms/GroomAssets/Hair/Hair_S_LowPonytail/Hair_S_LowPonytail"
target = "/Game/Studio/G_Athlete"
ue.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous([source.rsplit("/", 1)[0]], True)
ue.load_asset(source)
hair = lib.load_asset(target) if lib.does_asset_exist(target) else lib.duplicate_asset(source, target)
if not isinstance(hair, ue.GroomAsset):
    raise RuntimeError("Missing MetaHuman low ponytail")

physics = hair.get_editor_property("HairGroupsPhysics")
for i, group in enumerate(physics):
    group = group.copy()
    solver = group.get_editor_property("SolverSettings")
    solver.set_editor_property("enable_simulation", i == 1)
    solver.set_editor_property("SubSteps", 5)
    solver.set_editor_property("IterationCount", 5)
    group.set_editor_property("SolverSettings", solver)
    physics[i] = group
hair.set_editor_property("HairGroupsPhysics", physics)

groups = hair.get_editor_property("HairGroupsLOD")
for i, group in enumerate(groups):
    group = group.copy()
    levels = group.get_editor_property("LODs")
    for j, level in enumerate(levels):
        level = level.copy()
        level.set_editor_property("BindingType", ue.GroomBindingType.RIGID)
        if j == 0:
            level.set_editor_property("Simulation", ue.GroomOverrideType.ENABLE if i == 1 else ue.GroomOverrideType.DISABLE)
        levels[j] = level
    group.set_editor_property("LODs", levels)
    groups[i] = group
hair.set_editor_property("HairGroupsLOD", groups)
if not lib.save_loaded_asset(hair, False):
    raise RuntimeError("Could not save athlete groom")
ue.log("Athlete groom saved")
