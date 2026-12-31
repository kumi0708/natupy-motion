"""Build the portrait materials from the standard MetaHuman UV layout."""
import unreal as u
L=u.MaterialEditingLibrary
P=u.MaterialProperty
u.AssetRegistryHelpers.get_asset_registry().scan_paths_synchronous(['/MetaHumanCharacter/Lookdev_UHM/Skin/Textures/Scalable_Normals','/MetaHumanCharacter/Optional/BodyTextures'],True)

def make(name,code,roughness,mask=False):
    path='/Game/Studio/'+name
    if u.EditorAssetLibrary.does_asset_exist(path):
        m=u.load_asset(path)
        L.delete_all_material_expressions(m)
    else:
        m=u.AssetToolsHelpers.get_asset_tools().create_asset(name,'/Game/Studio',u.Material,u.MaterialFactoryNew())
    def node(cls,x,y):
        return L.create_material_expression(m,cls,x,y)
    uv=node(u.MaterialExpressionTextureCoordinate,-850,0)
    def formula(code,prop,y,scalar=False):
        c=node(u.MaterialExpressionCustom,-420,y)
        c.set_editor_property('code',code)
        if scalar: c.set_editor_property('output_type',u.CustomMaterialOutputType.CMOT_FLOAT1)
        arg=u.CustomInput()
        arg.set_editor_property('input_name','uv')
        c.set_editor_property('inputs',[arg])
        L.connect_material_expressions(uv,'',c,'uv')
        L.connect_material_property(c,'',prop)
    formula(code,P.MP_BASE_COLOR,0)
    formula('return '+roughness+';',P.MP_ROUGHNESS,220,True)
    if mask:
        m.set_editor_property('blend_mode',u.BlendMode.BLEND_MASKED)
        formula('return 1-smoothstep(.838,.846,uv.y);',P.MP_OPACITY_MASK,420,True)
        micro=node(u.MaterialExpressionTextureSample,-500,650)
        micro.set_editor_property('texture',u.load_asset('/MetaHumanCharacter/Textures/T_SkinMicroNormal'))
        micro.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
        tiling=node(u.MaterialExpressionTextureCoordinate,-810,650)
        tiling.set_editor_property('u_tiling',4)
        tiling.set_editor_property('v_tiling',4)
        L.connect_material_expressions(tiling,'',micro,'UVs')
        blend=node(u.MaterialExpressionMultiply,-225,645)
        blend.set_editor_property('const_b',.51)
        L.connect_material_expressions(micro,'RGB',blend,'A')
        flat=node(u.MaterialExpressionAdd,-95,720)
        up=node(u.MaterialExpressionConstant3Vector,-300,820)
        up.set_editor_property('constant',u.LinearColor(0,0,.49,1))
        L.connect_material_expressions(blend,'',flat,'A')
        L.connect_material_expressions(up,'',flat,'B')
        pores=node(u.MaterialExpressionTextureSample,-510,1200)
        pore_map=u.load_asset('/MetaHumanCharacter/Lookdev_UHM/Skin/Textures/Scalable_Normals/T_Pores_Neutral_Normal3C')
        u.log('Pore detail '+pore_map.get_path_name())
        pores.set_editor_property('texture',pore_map)
        pores.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_COLOR if pore_map.get_editor_property('srgb') else u.MaterialSamplerType.SAMPLERTYPE_LINEAR_COLOR)
        L.connect_material_expressions(tiling,'',pores,'UVs')
        unpack=node(u.MaterialExpressionCustom,-220,1200)
        tex_arg=u.CustomInput()
        tex_arg.set_editor_property('input_name','encoded')
        unpack.set_editor_property('inputs',[tex_arg])
        unpack.set_editor_property('code','return normalize(float3(encoded.xy*2-1,max(.25,encoded.z*2-1)));')
        L.connect_material_expressions(pores,'RGB',unpack,'encoded')
        detail=node(u.MaterialExpressionLinearInterpolate,160,720)
        detail.set_editor_property('const_alpha',.125)
        L.connect_material_expressions(flat,'',detail,'A')
        L.connect_material_expressions(unpack,'',detail,'B')
        L.connect_material_property(detail,'',P.MP_NORMAL)
        m.set_editor_property('shading_model',u.MaterialShadingModel.MSM_SUBSURFACE)
        formula('return float3(.39,.089,.047);',P.MP_SUBSURFACE_COLOR,885)
        formula('return .83;',P.MP_OPACITY,1110,True)
    m.set_editor_property('used_with_skeletal_mesh',True)
    u.EditorAssetLibrary.save_loaded_asset(m)

make('M_Complexion',"""
float x=abs(uv.x-.5), y=uv.y;
float2 p=float2(x,y);
float3 col=float3(.39,.184,.123);
float noise=frac(sin(dot(floor(uv*1950),float2(23.71,84.11)))*13671.31);
float blush=exp(-pow(length((p-float2(.154,.463))*float2(13,20)),2));
float eye=length((p-float2(.12,.38))*float2(11,24));
float nose=length((p-float2(.041,.504))*float2(44,91));
col=lerp(col,float3(.49,.153,.114),.4*blush);
col*=1-.35*exp(-eye*eye)-.74*exp(-nose*nose);
float b=saturate((x-.05)/.164);
float curve=.316-.021*sin(b*3.65)+.015*b;
float brow=(1-smoothstep(.005,.012,abs(y-curve)+.005*b)) * smoothstep(.047,.071,x)*(1-smoothstep(.178,.216,x));
col=lerp(col,float3(.028,.011,.008),brow*(.89+.10*noise));
float liner=(1-smoothstep(.002,.007,abs(y-.379)))*smoothstep(.068,.093,x)*(1-smoothstep(.156,.178,x));
col*=1-liner*.95;
float lip=length(float2(x/.087,(y-.587-.002*cos(x*88))/.023));
col=lerp(col,float3(.25,.038,.04),1-smoothstep(.76,1.09,lip));
col*=1-.65*exp(-abs(y-.586)*590)*(1-smoothstep(.07,.084,x));
col*=1-.26*smoothstep(.655,.768,y);
return col*(.97+.06*noise-.26*blush*step(.981,noise));
""",".54+.02*sin(uv.x*5600)",True)
make('M_Iris',"""
float2 p=uv-.5;
float r=length(p);
float angle=atan2(p.y,p.x);
float3 iris=float3(.068,.038,.016)*(1+.25*sin(123*angle)+.24*sin(44*angle+54*r));
iris*=.18+.82*smoothstep(.052,.069,r)*(1-smoothstep(.124,.159,r));
return lerp(iris,float3(.68,.63,.57),smoothstep(.151,.166,r));
""",".17")
make('M_Silk',"""
float fiber=.65+.35*sin(uv.x*1247+2*sin(uv.y*20));
return float3(.038,.014,.008)*fiber*(.7+.25*sin(uv.x*234)+.16*sin(uv.y*23));
""",".55+.065*sin(uv.x*1408)")
# Keep the full body rig, masking the surface covered by the race suit.
make('M_RunnerSkin','return float3(.39,.18,.12);','.52')
body=u.load_asset('/Game/Studio/M_RunnerSkin')
body.set_editor_property('blend_mode',u.BlendMode.BLEND_MASKED)
def add(cls,x,y):
    return L.create_material_expression(body,cls,x,y)
def texture(path,prop,y,normal=False):
    t=add(u.MaterialExpressionTextureSample,-450,y)
    t.set_editor_property('texture',u.load_asset('/MetaHumanCharacter/Optional/BodyTextures/'+path))
    if normal:
        t.set_editor_property('sampler_type',u.MaterialSamplerType.SAMPLERTYPE_NORMAL)
    if normal:
        L.connect_material_property(t,'RGB',prop)
    else:
        tint=add(u.MaterialExpressionConstant3Vector,-440,-550)
        tint.set_editor_property('constant',u.LinearColor(.92,.61,.47,1))
        albedo=add(u.MaterialExpressionMultiply,-160,-360)
        L.connect_material_expressions(t,'RGB',albedo,'A')
        L.connect_material_expressions(tint,'',albedo,'B')
        L.connect_material_property(albedo,'',prop)
texture('T_Skin_V2_Body_BC',P.MP_BASE_COLOR,-360)
texture('SurfaceDetail/T_Chr0023_Body_N',P.MP_NORMAL,620,True)
pos=add(u.MaterialExpressionPreSkinnedPosition,-900,430)
interp=add(u.MaterialExpressionVertexInterpolator,-670,430)
assert L.connect_material_expressions(pos,'',interp,'')
gate=add(u.MaterialExpressionCustom,-320,430)
arg=u.CustomInput()
arg.set_editor_property('input_name','p')
gate.set_editor_property('inputs',[arg])
gate.set_editor_property('output_type',u.CustomMaterialOutputType.CMOT_FLOAT1)
gate.set_editor_property('code','return step(31,abs(p.x))*step(62,abs(p.x)+p.y+(.5*(120-p.z)));')
assert L.connect_material_expressions(interp,'',gate,'p')
assert L.connect_material_property(gate,'',P.MP_OPACITY_MASK)
L.recompile_material(body)

u.EditorAssetLibrary.save_loaded_asset(body)
