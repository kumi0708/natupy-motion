#pragma once
#include "ChaosCloth/ChaosClothConfig.h"
#include "ChaosCloth/ChaosClothConstraints.h"
#include "ChaosCloth/ChaosClothingSimulationMesh.h"
#include "ChaosCloth/ChaosClothingSimulationConfig.h"
#include "ChaosCloth/ChaosClothingSimulationCloth.h"
#include "ChaosCloth/ChaosClothingSimulationSolver.h"

// One identity skin influence per vertex. The animation targets already include
// thorax motion and the NatuPy surface readout. Simulation units are cm, Z-up.
class FJersey final : public Chaos::FClothingSimulationMesh
{
 const int W,H;
 const FString Panel;
 const bool Limb;
 TArray<FVector3f> Targets,Normals,Offsets;
 TArray<uint32> Triangles;
 TArray<float> Travel;
 TArray<FClothVertBoneData> Skin;
 TArray<int32> Map{0};
 TArray<FTransform> Bones{FTransform::Identity};
 TArray<FMatrix44f> Matrices{FMatrix44f::Identity};
 FTransform Identity=FTransform::Identity;
 Chaos::FClothingSimulationConfig Config;
 TUniquePtr<Chaos::FClothingSimulationCloth> Cloth;
 TUniquePtr<Chaos::FClothingSimulationSolver> Solver;
 int32 Steps=0;
public:
 explicit FJersey(int Width=36,int Height=25,FString Name=TEXT("Torso"))
  :FClothingSimulationMesh(Name),W(Width),H(Height),Panel(Name),Limb(Name!=TEXT("Torso"))
 {
  for(int j=0;j<=H;j++) for(int i=0;i<W;i++)
  {
   int K=j*W+i,L=j*W+(i+1)%W;
   if(j<H) Triangles.Append({uint32(K),uint32(L),uint32(K+W),uint32(L),uint32(L+W),uint32(K+W)});
   float A=2*UE_PI*i/W;
   Normals.Emplace(-FMath::Cos(A),FMath::Sin(A),0);
   // Pin shoulders, collar and elastic band. The hem has 16 mm of free travel.
   if(Limb)
   {
    float Ease=FMath::Sin(UE_PI*j/H);
    Travel.Add((j==0 || j==H) ? 0.f : Ease*(Panel.Contains(TEXT("Sleeve"))?.65f:.51f));
   }
   else Travel.Add(j>=18 || j==7 || j==6 ? 0.f : j<6 ? 1.6f-.23f*j : .43f);
   FClothVertBoneData& B=Skin.AddDefaulted_GetRef();
   B.NumInfluences=1; B.BoneIndices[0]=0; B.BoneWeights[0]=1;
  }
  Targets.SetNumZeroed(Skin.Num());
  Offsets.SetNumZeroed(Skin.Num());
  auto* Props=NewObject<UChaosClothConfig>();
  Props->bUseSelfCollisions=true;
  Props->SelfCollisionThickness=Limb?.16f:.22f;
  Props->SelfCollisionFriction=.32f;
  Props->EdgeStiffnessWeighted={.82f,.82f};
  Props->BendingStiffnessWeighted={.16f,.16f};
  Props->AreaStiffnessWeighted={.62f,.62f};
  Props->DampingCoefficient=.065f;
  Props->TetherStiffness={0.f,0.f};
  Props->AnimDriveStiffness={.13f,.13f};
  Props->AnimDriveDamping={.18f,.18f};
  Config.Initialize(Props,nullptr,true);
 }
 ~FJersey() override { if(Solver) Solver->RemoveCloths(); }
 int32 GetNumLODs() const override{return 1;}
 int32 GetLODIndex() const override{return 0;}
 int32 GetOwnerLODIndex(int32) const override{return 0;}
 bool IsValidLODIndex(int32 I) const override{return I==0;}
 int32 GetNumPoints(int32) const override{return Targets.Num();}
 int32 GetNumPatternPoints(int32) const override{return 0;}
 TConstArrayView<FVector3f> GetPositions(int32) const override{return Targets;}
 TConstArrayView<FVector3f> GetNormals(int32) const override{return Normals;}
 TConstArrayView<uint32> GetIndices(int32) const override{return Triangles;}
 TConstArrayView<FVector2f> GetPatternPositions(int32) const override{return {};}
 TConstArrayView<uint32> GetPatternIndices(int32) const override{return {};}
 TConstArrayView<uint32> GetPatternToWeldedIndices(int32) const override{return {};}
 TArray<FName> GetWeightMapNames(int32) const override{return {FName(TEXT("MaxDistance"))};}
 TMap<FString,int32> GetWeightMapIndices(int32) const override{return {{TEXT("MaxDistance"),0}};}
 TArray<TConstArrayView<float>> GetWeightMaps(int32) const override{return {MakeConstArrayView(Travel)};}
 TMap<FString,const TSet<int32>*> GetVertexSets(int32) const override{return {};}
 TMap<FString,const TSet<int32>*> GetFaceSets(int32) const override{return {};}
 TMap<FString,TConstArrayView<int32>> GetFaceIntMaps(int32) const override{return {};}
 TArray<TConstArrayView<TTuple<int32,int32,float>>> GetTethers(int32,bool) const override{return {};}
 int32 GetReferenceBoneIndex() const override{return 0;}
 FTransform GetReferenceBoneTransform() const override{return Identity;}
 const TArray<FTransform>& GetBoneTransforms() const override{return Bones;}
 const FTransform& GetComponentToWorldTransform() const override{return Identity;}
 const TArray<FMatrix44f>& GetRefToLocalMatrices() const override{return Matrices;}
 TConstArrayView<int32> GetBoneMap() const override{return Map;}
 TConstArrayView<FClothVertBoneData> GetBoneData(int32) const override{return Skin;}
 TConstArrayView<FMeshToMeshVertData> GetTransitionUpSkinData(int32) const override{return {};}
 TConstArrayView<FMeshToMeshVertData> GetTransitionDownSkinData(int32) const override{return {};}

 void Simulate(TArrayView<FVector> Grid,double Dt,double Yaw,double Lateral,double Height)
 {
  const int Pitch=4*W+(Limb?1:0);
  check(Grid.Num()==Pitch*(4*H+1));
  const FQuat Rotation(FVector::UpVector,-Yaw);
  const FVector Translation(0,Lateral,Height);
  for(int j=0;j<=H;j++) for(int i=0;i<W;i++)
  {
   const FVector P=Grid[j*4*Pitch+i*4];
   Targets[j*W+i]=FVector3f((Rotation.RotateVector(FVector(-P.Z,P.X,P.Y))+Translation)*100.);
  }
  if(!Solver)
  {
   Cloth=MakeUnique<Chaos::FClothingSimulationCloth>(&Config,this,TArray<Chaos::FClothingSimulationCollider*>(),0);
   Solver=MakeUnique<Chaos::FClothingSimulationSolver>();
   Solver->SetGravity(FVector3f(0,0,-980.665f));
   Solver->AddCloth(Cloth.Get());
  }
  if(Dt>0)
  {
   Solver->Update(float(FMath::Min(Dt,1./30)));
   if(Steps==7)
   {
    const auto& C=Solver->GetClothConstraints(Cloth->GetParticleRangeId(Solver.Get()));
    UE_LOG(LogTemp,Display,TEXT("Cloth %s self collision constraints=%d"),*Panel,C.GetSelfCollisionConstraints().IsValid());
   }
   auto X=Cloth->GetParticlePositions(Solver.Get());
   double Peak=0;
   for(int k=0;k<X.Num();k++)
   {
    FVector Delta=Rotation.UnrotateVector(FVector(X[k])-FVector(Targets[k]));
    if(Delta.ContainsNaN()) Delta=FVector::ZeroVector;
    Delta=Delta.GetClampedToMaxSize(Travel[k]);
    Peak=FMath::Max(Peak,Delta.Size());
    Offsets[k]=FVector3f(Delta.Y,Delta.Z,-Delta.X)*.01f;
   }
   if(++Steps==8) UE_LOG(LogTemp,Display,TEXT("Chaos Cloth %s: %d particles, peak travel %.3f cm"),*Panel,X.Num(),Peak);
  }
  for(int j=0;j<4*H;j++)
  {
   FVector Center(0,0,-.036);
   if(Limb) Center=(Grid[j*Pitch]+Grid[j*Pitch+2*W])*.5;
   for(int i=0;i<4*W;i++)
   {
   int A=(j/4)*W+i/4,B=(j/4)*W+(i/4+1)%W;
   float u=(i%4)*.25f,v=(j%4)*.25f;
   FVector Delta(FMath::Lerp(FMath::Lerp(Offsets[A],Offsets[B],u),FMath::Lerp(Offsets[A+W],Offsets[B+W],u),v));
   // Limit penetration into the fitted surface.
   FVector& P=Grid[j*Pitch+i];
   FVector N=(P-Center);
   if(!Limb) N.Y=0;
   N.Normalize();
   P+=Delta-N*FMath::Min(0.,(Delta|N)+.001);
   }
   if(Limb) Grid[j*Pitch+4*W]=Grid[j*Pitch];
  }
 }
};
