#pragma once
#include "Components/PoseableMeshComponent.h"
#include "Engine/SkeletalMesh.h"

// Convert the motion lab's (left, up, forward) metres to MetaHuman centimetres.
struct FRunnerBody
{
 TMap<FName,FTransform> Bind;
 void Init(UPoseableMeshComponent* Body)
 {
  const auto& Ref=Body->GetSkinnedAsset()->GetRefSkeleton();
  auto Pose=Ref.GetRefBonePose();
  for(int i=0;i<Pose.Num();++i)
  {
   int Parent=Ref.GetParentIndex(i);
   if(Parent>=0) Pose[i]*=Pose[Parent];
   Bind.Add(Ref.GetBoneName(i),Pose[i]);
  }
  UE_LOG(LogTemp,Display,TEXT("MetaHuman body %d bones"),Pose.Num());
 }
 void Drive(UPoseableMeshComponent* Body,int Side,FVector Hip,FVector Knee,FVector Ankle,FVector Shoulder,FVector Elbow,FVector Wrist,double Pitch)
 {
  auto Local=[](FVector V){return FVector(V.X,V.Z,V.Y)*100.;};
  auto Set=[&](FName Name,FVector P,FQuat Rotation){
   Body->SetBoneTransformByName(Name,FTransform(Rotation*Bind.FindChecked(Name).GetRotation(),Local(P)),EBoneSpaces::ComponentSpace);
  };
  if(Side<0)
  {
   Set(TEXT("pelvis"),FVector(0,Hip.Y+.03,Hip.Z),FQuat::Identity);
   for(int j=1;j<=5;++j)
   {
    FName Spine(*FString::Printf(TEXT("spine_0%d"),j));
    const double T=(Bind.FindChecked(Spine).GetLocation().Z-87.07)/32.02;
    Set(Spine,FMath::Lerp(FVector(0,Hip.Y+.03,Hip.Z),FVector(0,.056,-.035),T),FQuat::Identity);
   }
   Set(TEXT("neck_01"),FVector(0,.188,-.044),FQuat::Identity);
   Set(TEXT("head"),FVector(0,.294,-.044),FQuat::Identity);
  }
  auto Bone=[Side](FString Base){return FName(*(Base+(Side<0?TEXT("_r"):TEXT("_l"))));};
  auto Aim=[&](FName A,FName B,FVector P,FVector Q){
   auto R=FQuat::FindBetweenNormals((Bind.FindChecked(B).GetLocation()-Bind.FindChecked(A).GetLocation()).GetSafeNormal(),Local(Q-P).GetSafeNormal());
   Set(A,P,R);
   return R;
  };
  Aim(Bone(TEXT("thigh")),Bone(TEXT("calf")),Hip,Knee);
  Aim(Bone(TEXT("calf")),Bone(TEXT("foot")),Knee,Ankle);
  Set(Bone(TEXT("foot")),Ankle,FQuat(FVector::ForwardVector,-Pitch));
  Aim(Bone(TEXT("upperarm")),Bone(TEXT("lowerarm")),Shoulder,Elbow);
  auto R=Aim(Bone(TEXT("lowerarm")),Bone(TEXT("hand")),Elbow,Wrist);
  Set(Bone(TEXT("hand")),Wrist,R);
 }
};
