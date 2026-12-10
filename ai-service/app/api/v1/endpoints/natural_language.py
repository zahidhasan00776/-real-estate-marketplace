from fastapi import APIRouter
from app.core.responses import success_response
from app.schemas.natural_language import SearchRequest, DescriptionRequest, ExplanationRequest
from app.services.natural_language_service import extract_search_criteria, generate_description, explain_match

router = APIRouter()


@router.post("/search")
async def parse_search(request: SearchRequest):
    criteria = await extract_search_criteria(request.query)
    return success_response(data={"criteria": criteria.model_dump()}, message="Search criteria extracted")


@router.post("/description")
async def create_description(request: DescriptionRequest):
    description = await generate_description(request.details)
    return success_response(data={"description": description}, message="Draft description generated")


@router.post("/explain")
async def match_explanation(request: ExplanationRequest):
    explanation = await explain_match(request.criteria, request.property)
    return success_response(data={"explanation": explanation}, message="Match explanation generated")
